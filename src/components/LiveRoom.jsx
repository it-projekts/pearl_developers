// The live lesson itself, inside the site: video grid, microphone, camera,
// screen sharing, chat and leave. Loaded only when someone joins a lesson.
import { LiveKitRoom, RoomAudioRenderer, VideoConference } from '@livekit/components-react'
import '@livekit/components-styles'

const camera = { resolution: { width: 1280, height: 720, frameRate: 30 } }
const voice = { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
// kept outside the component: a new options object on every redraw would make LiveKit rebuild the room and drop the call
const roomOptions = { adaptiveStream: true, dynacast: true, videoCaptureDefaults: camera, audioCaptureDefaults: voice }

export default function LiveRoom({ url, token, mic, cam, onLeave, onError, onDevice }) {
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
      onDisconnected={onLeave}
      onError={onError}
      onMediaDeviceFailure={onDevice}
    >
      <VideoConference />
      <RoomAudioRenderer />
    </LiveKitRoom>
  )
}
