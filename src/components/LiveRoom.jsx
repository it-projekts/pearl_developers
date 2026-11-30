// The live lesson itself, inside the site: video grid, microphone, camera,
// screen sharing, chat and leave, plus our own bar for raised hands and ending the class.
// Loaded only when someone joins a lesson.
import { useEffect, useState } from 'react'
import { LiveKitRoom, RoomAudioRenderer, VideoConference, useLocalParticipant, useParticipants, useRoomContext } from '@livekit/components-react'
import { DisconnectReason, RoomEvent } from 'livekit-client'
import '@livekit/components-styles'

const camera = { resolution: { width: 1280, height: 720, frameRate: 30 } }
const voice = { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
// kept outside the component: a new options object on every redraw would make LiveKit rebuild the room and drop the call
const roomOptions = { adaptiveStream: true, dynacast: true, videoCaptureDefaults: camera, audioCaptureDefaults: voice }

const handUp = (p) => p?.attributes?.hand === '1'

// Raise hand, who has a hand up, screen sharing help on phones, and End class for the tutor
function ClassBar({ tutor, onEnd }) {
  const room = useRoomContext()
  const { localParticipant } = useLocalParticipant()
  const people = useParticipants()
  const [, redraw] = useState(0)
  const [tip, setTip] = useState('')
  const [ending, setEnding] = useState(false)

  // hands go up and down through participant attributes; redraw when they change
  useEffect(() => {
    const f = () => redraw((n) => n + 1)
    room.on(RoomEvent.ParticipantAttributesChanged, f)
    return () => { room.off(RoomEvent.ParticipantAttributesChanged, f) }
  }, [room])

  const mine = handUp(localParticipant)
  const hands = people.filter(handUp).map((p) => (p.isLocal ? 'You' : p.name || 'Someone'))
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
      <span className="os-cb-hands" role="status">{hands.length ? `✋ ${hands.join(', ')}` : ''}</span>
      {tutor && <button type="button" className="os-cb-btn os-cb-end" onClick={end} disabled={ending}>{ending ? 'Ending…' : 'End class'}</button>}
      {tip && <p className="os-cb-tip" role="alert">{tip} <button type="button" onClick={() => setTip('')}>OK</button></p>}
    </div>
  )
}

export default function LiveRoom({ url, token, mic, cam, tutor, onEnd, onLeave, onError, onDevice }) {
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
      <ClassBar tutor={tutor} onEnd={onEnd} />
      <VideoConference />
      <RoomAudioRenderer />
    </LiveKitRoom>
  )
}
