export async function startLoopback(stream, onTrack, onState, maxBitrate){
  const sender=new RTCPeerConnection({iceServers:[]}), receiver=new RTCPeerConnection({iceServers:[]});
  let closed=false; const pendingA=[],pendingB=[];
  const close=()=>{if(closed)return;closed=true;sender.close();receiver.close();};
  const relay=async(pc,candidate,queue)=>{if(closed||!candidate)return;if(!pc.remoteDescription){queue.push(candidate);return;}try{await pc.addIceCandidate(candidate);}catch(e){if(!closed)onState('ICE 오류: '+e.name);}};
  sender.onicecandidate=e=>void relay(receiver,e.candidate,pendingB);receiver.onicecandidate=e=>void relay(sender,e.candidate,pendingA);
  receiver.ontrack=e=>{if(!closed)onTrack(new MediaStream([e.track]));};
  for(const pc of [sender,receiver])pc.onconnectionstatechange=()=>{if(!closed)onState(sender.connectionState+' / '+receiver.connectionState);};
  try{const tx=sender.addTrack(stream.getVideoTracks()[0],stream);let p=tx.getParameters();if(p.encodings?.length){p.encodings[0].maxBitrate=maxBitrate;await tx.setParameters(p).catch(()=>{});}await sender.setLocalDescription(await sender.createOffer());await receiver.setRemoteDescription(sender.localDescription);for(const c of pendingB.splice(0))await relay(receiver,c,pendingB);await receiver.setLocalDescription(await receiver.createAnswer());await sender.setRemoteDescription(receiver.localDescription);for(const c of pendingA.splice(0))await relay(sender,c,pendingA);return {sender,receiver,close};}catch(e){close();throw e;}
}
