// Test-only synthetic microphone for tests/phone_wave52_test.py (never loaded by the app).
// navigator.mediaDevices.getUserMedia -> a MediaStream from its own AudioContext: a voice-like tone (sing / hush) and a clap burst.
// window.__micMock.mode = 'ok' | 'deny' | 'missing' decides what the next getUserMedia call does.
(()=>{const M=window.__micMock={mode:'ok',calls:0,constraints:null};
  if(!navigator.mediaDevices)return;
  navigator.mediaDevices.getUserMedia=async c=>{M.calls++;M.constraints=c;
    if(M.mode==='deny')throw new DOMException('Permission denied','NotAllowedError');
    if(M.mode==='missing')throw new DOMException('Requested device not found','NotFoundError');
    const ac=new AudioContext();try{await ac.resume()}catch(e){}
    const osc=ac.createOscillator(),g=ac.createGain(),dest=ac.createMediaStreamDestination();
    const re=new Float32Array([0,0,0,0,0]),im=new Float32Array([0,1,.55,.3,.15]);osc.setPeriodicWave(ac.createPeriodicWave(re,im));   // voice-like harmonics
    g.gain.value=0;osc.connect(g);g.connect(dest);osc.start();
    Object.assign(M,{ac,osc,g,dest,
      sing(hz,amp){osc.frequency.setValueAtTime(hz,ac.currentTime);g.gain.setTargetAtTime(amp==null?.25:amp,ac.currentTime,.004)},
      hush(){g.gain.setTargetAtTime(0,ac.currentTime,.004)},
      clap(){const n=Math.floor(ac.sampleRate*.04),b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0);let s=12345;
        for(let i=0;i<n;i++){s=(s*1664525+1013904223)>>>0;d[i]=(s/2147483648-1)*Math.exp(-i/(ac.sampleRate*.007))}
        const src=ac.createBufferSource(),hp=ac.createBiquadFilter(),gg=ac.createGain();src.buffer=b;hp.type='highpass';hp.frequency.value=1200;gg.gain.value=1;
        src.connect(hp);hp.connect(gg);gg.connect(dest);src.start()}});
    return dest.stream}})();
