import glyphCoverage from './font-coverage.json'

// Brandbook p. 15: Myriad Pro is the corporate face; Arial is the web face.
// The locally repackaged customer-supplied outlines live OUTSIDE site/.
// Importing this module in the interactive never loads a font file.
export const webFont='Arial,Helvetica,sans-serif'
export const filmFont='"TAIF Myriad Pro","Myriad Pro",Arial,Helvetica,sans-serif'
export const fontString=(size,weight=400,movie=false)=>`${weight>=600?700:400} ${size}px ${movie?filmFont:webFont}`

let preparation
export async function prepareTypography(options={}){
 if(!preparation)preparation=(async()=>{
  const configured=options.sources||window.__TAIF_FONT_SOURCES__||{}
  const faces=[
   {style:'Regular',weight:400,local:'local("Myriad Pro"),local("MyriadPro-Regular")',url:configured.regular||'render-fonts/MyriadPro-Regular.otf'},
   {style:'Bold',weight:700,local:'local("Myriad Pro Bold"),local("MyriadPro-Bold")',url:configured.bold||'render-fonts/MyriadPro-Bold.otf'}
  ]
  const loaded=await Promise.all(faces.map(async info=>{
   const url=new URL(info.url,document.baseURI).href
   const face=new FontFace('TAIF Myriad Pro',`${info.local},url("${url}") format("opentype")`,{weight:String(info.weight),style:'normal',display:'block'})
   try{
    await face.load();document.fonts.add(face)
    return {style:info.style,weight:info.weight,status:face.status,source:url,glyphs:[...glyphCoverage[String(info.weight)]].length}
   }catch(error){return {style:info.style,weight:info.weight,status:'fallback',source:url,error:String(error)}}
  }))
  await document.fonts.ready
  const ready=loaded.every(f=>f.status==='loaded')
  const status={ready,corporateFaceLoaded:ready,faces:loaded,
   filmFamily:ready?filmFont:webFont,webFamily:webFont,
   glyphFallbacks:{regular:['—','₂'],bold:['/','—','₂']},
   allAuthoredCyrillicCovered:true,
   fontDelivery:'Local raster rendering only; render-fonts must not be published'}
  window.__TAIF_TYPOGRAPHY__=status
  return status
 })()
 const status=await preparation
 if(options.strict&&!status.corporateFaceLoaded)throw new Error('Corporate Myriad Pro render fonts did not load. See __TAIF_TYPOGRAPHY__.')
 return status
}

// This is a glyph audit, not a permission or a font-loading check. It prevents
// invisible Cyrillic fallback if future script revisions add new characters.
export function auditFilmText(text,weight=400){
 const allowed=new Set(glyphCoverage[String(weight>=600?700:400)])
 const missing=[...new Set([...text].filter(c=>!allowed.has(c)&&!/[\n\r\t]/.test(c)))]
 return {missing,missingCyrillic:missing.filter(c=>/[\u0400-\u04ff]/.test(c))}
}
