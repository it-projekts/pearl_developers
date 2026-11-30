// The live lesson itself, inside the site: video grid, microphone, camera,
// screen sharing, chat and leave. Loaded only when someone joins a lesson.
import { LiveKitRoom, RoomAudioRenderer, VideoConference } from '@livekit/components-react'
import '@livekit/components-styles'

const camera = { resolution: { width: 1280, height: 720, frameRate: 30 } }
const voice = { echoCancellation: true, noiseSuppression: true, autoGainControl: true }

export default function LiveRoom({ url, token, mic, cam, onLeave, onError }) {
  return (
    <LiveKitRoom
      className="os-room"
      data-lk-theme="default"
      serverUrl={url}
      token={token}
      connect
      audio={mic ? voice : false}
      video={cam ? camera : false}
      options={{ adaptiveStream: true, dynacast: true, videoCaptureDefaults: camera, audioCaptureDefaults: voice }}
      onDisconnected={onLeave}
      onError={onError}
    >
      <VideoConference />
      <RoomAudioRenderer />
    </LiveKitRoom>
  )
}
