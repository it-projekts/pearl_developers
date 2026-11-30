// The live lesson itself, inside the site: video grid, microphone, camera,
// screen sharing, chat and leave, plus our own bar for raised hands and ending the class.
// Loaded only when someone joins a lesson.
import { useEffect, useRef, useState } from 'react'
import { LiveKitRoom, RoomAudioRenderer, VideoConference, useLocalParticipant, useParticipants, useRoomContext } from '@livekit/components-react'
import { DisconnectReason, RoomEvent } from 'livekit-client'
import '@livekit/components-styles'

const camera = { resolution: { width: 1280, height: 720, frameRate: 30 } }
const voice = { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
// kept outside the component: a new options object on every redraw would make LiveKit rebuild the room and drop the call
const roomOptions = { adaptiveStream: true, dynacast: true, videoCaptureDefaults: camera, audioCaptureDefaults: voice }

const handUp = (p) => p?.attributes?.hand === '1'
const isRecording = (p) => p?.attributes?.rec === '1'
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

// Records the class to the tutor's own computer: the browser captures the class tab
// (with "Share tab audio" ticked for students' voices), the tutor's microphone is mixed in,
// and the video file downloads when recording stops. Computers only.
function useRecorder(room, title, onStatus) {
  const rec = useRef(null)
  const [secs, setSecs] = useState(-1) // -1 = not recording
  const canRecord = typeof window !== 'undefined' && !!navigator.mediaDevices?.getDisplayMedia && typeof MediaRecorder !== 'undefined'

  const stop = () => rec.current?.recorder.state === 'recording' && rec.current.recorder.stop()

  const start = async () => {
    let screen
    try {
      screen = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: true, preferCurrentTab: true, selfBrowserSurface: 'include', systemAudio: 'include' })
    } catch {
      return onStatus('Recording was not started.')
    }
    // mix the tab's sound (other people) with this computer's microphone
    const ctx = new AudioContext()
    const mix = ctx.createMediaStreamDestination()
    const add = (track) => { if (track) ctx.createMediaStreamSource(new MediaStream([track])).connect(mix) }
    add(screen.getAudioTracks()[0])
    add(room.localParticipant.getTrackPublication('microphone')?.track?.mediaStreamTrack)
    const stream = new MediaStream([...screen.getVideoTracks(), ...mix.stream.getAudioTracks()])
    const type = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'].find((t) => MediaRecorder.isTypeSupported(t)) || ''
    const recorder = new MediaRecorder(stream, type ? { mimeType: type, videoBitsPerSecond: 2_500_000 } : undefined)
    const chunks = []
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data)
    recorder.onstop = () => {
      clearInterval(rec.current?.timer)
      screen.getTracks().forEach((t) => t.stop())
      ctx.close().catch(() => {})
      room.localParticipant.setAttributes({ rec: '' }).catch(() => {})
      setSecs(-1)
      const blob = new Blob(chunks, { type: recorder.mimeType || 'video/webm' })
      const a = document.createElement('a')
      const day = new Date().toISOString().slice(0, 16).replace('T', ' ').replace(':', '-')
      a.href = URL.createObjectURL(blob)
      a.download = `${(title || 'Class').replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 60)} ${day}.${/mp4/.test(recorder.mimeType) ? 'mp4' : 'webm'}`
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 10000)
      onStatus('Recording saved to your Downloads folder.')
    }
    screen.getVideoTracks()[0].addEventListener('ended', stop) // the browser's own "Stop sharing" button
    recorder.start(1000)
    setSecs(0)
    rec.current = { recorder, timer: setInterval(() => setSecs((n) => n + 1), 1000) }
    // tell everyone in the class that it is being recorded
    room.localParticipant.setAttributes({ rec: '1' }).catch(() => {})
    if (!screen.getAudioTracks().length) onStatus('Recording without the class sound. Next time tick "Share tab audio" so students’ voices are included.')
  }
  useEffect(() => () => stop(), []) // leaving the class stops and saves the recording
  return { canRecord, recording: secs >= 0, secs, start, stop }
}

// Raise hand, who has a hand up, screen sharing help on phones, and End class for the tutor
function ClassBar({ tutor, title, onEnd }) {
  const room = useRoomContext()
  const { localParticipant } = useLocalParticipant()
  const people = useParticipants()
  const [, redraw] = useState(0)
  const [tip, setTip] = useState('')
  const [ending, setEnding] = useState(false)
  const recorder = useRecorder(room, title, setTip)
  const [full, setFull] = useState(false)
  const canFull = typeof document !== 'undefined' && (document.fullscreenEnabled || document.webkitFullscreenEnabled)
  useEffect(() => {
    const f = () => setFull(Boolean(document.fullscreenElement || document.webkitFullscreenElement))
    document.addEventListener('fullscreenchange', f)
    document.addEventListener('webkitfullscreenchange', f)
    return () => { document.removeEventListener('fullscreenchange', f); document.removeEventListener('webkitfullscreenchange', f) }
  }, [])
  const toggleFull = (e) => {
    const box = e.currentTarget.closest('.os-room')
    if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document)
    else (box.requestFullscreen || box.webkitRequestFullscreen)?.call(box)
  }

  // hands go up and down through participant attributes; redraw when they change
  useEffect(() => {
    const f = () => redraw((n) => n + 1)
    room.on(RoomEvent.ParticipantAttributesChanged, f)
    return () => { room.off(RoomEvent.ParticipantAttributesChanged, f) }
  }, [room])

  const mine = handUp(localParticipant)
  const hands = people.filter(handUp).map((p) => (p.isLocal ? 'You' : p.name || 'Someone'))
  const someoneRecording = people.some(isRecording)
  const toggleHand = () => localParticipant.setAttributes({ hand: mine ? '' : '1' }).catch(() => setTip('Could not raise your hand. Try again.'))
  const canShare = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getDisplayMedia // phones' browsers lack this

  const end = async () => {
    if (!window.confirm('End this class for everyone?')) return
    setEnding(true)
    const ok = await onEnd()
    if (!ok) { setEnding(false); setTip('Could not end the class. Try again.') }
  }

  return (
    <div className="os-classbar">
      <button type="button" className={`os-cb-btn${mine ? ' is-on' : ''}`} onClick={toggleHand} aria-pressed={mine}>
        <span aria-hidden="true">✋</span> {mine ? 'Lower hand' : 'Raise hand'}
      </button>
      {!canShare && (
        <button type="button" className="os-cb-btn" onClick={() => setTip('Phone browsers cannot share the screen. To share your screen, join from a computer using Chrome, Edge or Firefox.')}>
          Share screen
        </button>
      )}
      {canFull && <button type="button" className="os-cb-btn" onClick={toggleFull} aria-pressed={full}>{full ? 'Exit full screen' : 'Full screen'}</button>}
      {tutor && recorder.canRecord && (
        <button type="button" className={`os-cb-btn${recorder.recording ? ' is-rec' : ''}`} onClick={recorder.recording ? recorder.stop : recorder.start}>
          {recorder.recording ? `Stop recording ${clock(recorder.secs)}` : 'Record'}
        </button>
      )}
      {someoneRecording && <span className="os-cb-rec" role="status">Recording</span>}
      <span className="os-cb-hands" role="status">{hands.length ? `✋ ${hands.join(', ')}` : ''}</span>
      {tutor && <button type="button" className="os-cb-btn os-cb-end" onClick={end} disabled={ending}>{ending ? 'Ending…' : 'End class'}</button>}
      {tip && <p className="os-cb-tip" role="alert">{tip} <button type="button" onClick={() => setTip('')}>OK</button></p>}
    </div>
  )
}

export default function LiveRoom({ url, token, mic, cam, tutor, title, onEnd, onLeave, onError, onDevice }) {
  return (
    <LiveKitRoom
      className="os-room"
      data-lk-theme="default"
      serverUrl={url}
      token={token}
      connect
      audio={mic ? voice : false}
      video={cam ? camera : false}
      options={roomOptions}
      onDisconnected={(reason) => onLeave(reason === DisconnectReason.ROOM_DELETED ? 'ended' : 'left')}
      onError={onError}
      onMediaDeviceFailure={onDevice}
    >
      <ClassBar tutor={tutor} title={title} onEnd={onEnd} />
      <VideoConference />
      <RoomAudioRenderer />
    </LiveKitRoom>
  )
}
