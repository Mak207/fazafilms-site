class HogerCapture extends AudioWorkletProcessor{
 constructor(){super();this.buf=new Float32Array(2048);this.ptr=0}
 process(inputs){
  const ch=inputs[0]?.[0];
  if(ch)for(let i=0;i<ch.length;i++){
   this.buf[this.ptr++]=ch[i];
   if(this.ptr===this.buf.length){this.port.postMessage(this.buf);this.ptr=0}
  }
  return true
 }
}
registerProcessor('hoger-capture',HogerCapture);
