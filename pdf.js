/* Lab 6 PDF report. Uses Canvas and a small PDF writer: no CDN or downloads. */
(() => {
  'use strict';
  const WIDTH = 760;
  const HEIGHT = 1075; // A4 ratio
  const SCALE = 1.45;
  const LEFT = 58;
  const RIGHT = WIDTH - LEFT;
  const FOOT = HEIGHT - 62;
  const MAXY = HEIGHT - 96;
  const colors = {ink:'#233441', muted:'#5e7180', faint:'#dee5e9', blue:'#3d657e'};
  const bytes = s => new TextEncoder().encode(s);
  const str = value => String(value == null ? '' : value);
  function createPDF(jpegs) {
    // Construct a valid PDF 1.4 with one JPEG-backed A4 page for each canvas.
    const objects = new Map(), pages=[];
    objects.set(1, bytes('<< /Type /Catalog /Pages 2 0 R >>'));
    const media = '[0 0 595.28 841.89]';
    jpegs.forEach((jpeg,i) => {
      const pid=3+i*3, iid=pid+1, cid=pid+2;
      pages.push(`${pid} 0 R`);
      objects.set(pid, bytes(`<< /Type /Page /Parent 2 0 R /MediaBox ${media} /Resources << /XObject << /Im0 ${iid} 0 R >> >> /Contents ${cid} 0 R >>`));
      const raw=Uint8Array.from(atob(jpeg.split(',')[1]), c=>c.charCodeAt(0));
      const imgHeader=bytes(`<< /Type /XObject /Subtype /Image /Width ${Math.round(WIDTH*SCALE)} /Height ${Math.round(HEIGHT*SCALE)} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${raw.length} >>\nstream\n`);
      objects.set(iid, merge([imgHeader,raw,bytes('\nendstream')]));
      const content=bytes('q 595.28 0 0 841.89 0 0 cm /Im0 Do Q');
      objects.set(cid,merge([bytes(`<< /Length ${content.length} >>\nstream\n`),content,bytes('\nendstream')]));
    });
    objects.set(2,bytes(`<< /Type /Pages /Kids [${pages.join(' ')}] /Count ${pages.length} >>`));
    const out=[bytes('%PDF-1.4\n%\xC2\xB5\xC2\xB5\n')], offsets=[0];
    let offset=out[0].length;
    for(let i=1;i<=2+jpegs.length*3;i++){
      offsets[i]=offset;
      const obj=merge([bytes(`${i} 0 obj\n`),objects.get(i),bytes('\nendobj\n')]);
      out.push(obj);offset+=obj.length;
    }
    const xrefStart=offset;
    const xref=`xref\n0 ${offsets.length}\n0000000000 65535 f \n`+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+
      `trailer\n<< /Root 1 0 R /Size ${offsets.length} >>\nstartxref\n${xrefStart}\n%%EOF`;
    out.push(bytes(xref));
    return new Blob(out,{type:'application/pdf'});
  }
  function merge(parts){const length=parts.reduce((sum,p)=>sum+p.length,0),result=new Uint8Array(length);let offset=0;for(const p of parts){result.set(p,offset);offset+=p.length;}return result;}
  class Report {
    constructor(state,meta){this.s=state;this.m=meta;this.pages=[];this.c=null;this.ctx=null;this.y=0;this.page();}
    page(){
      const canvas=document.createElement('canvas');canvas.width=Math.round(WIDTH*SCALE);canvas.height=Math.round(HEIGHT*SCALE);
      const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw new Error('Canvas is unavailable.');
      ctx.scale(SCALE,SCALE);ctx.fillStyle='white';ctx.fillRect(0,0,WIDTH,HEIGHT);
      this.c=canvas;this.ctx=ctx;this.pages.push(canvas);this.y=87;
      ctx.fillStyle=colors.muted;ctx.font='700 12px Arial, sans-serif';ctx.fillText('LING3306   CORPUS LINGUISTICS',LEFT,36);
      ctx.textAlign='right';ctx.fillText('LAB 06',RIGHT,36);ctx.textAlign='left';
      this.rule(49,2,colors.ink);
    }
    rule(y,width=1,color=colors.faint){this.ctx.fillStyle=color;this.ctx.fillRect(LEFT,y,RIGHT-LEFT,width);}
    ensure(h){if(this.y+h>MAXY)this.page();}
    style(size=14,bold=false,color=colors.ink){this.ctx.font=`${bold?'700':'400'} ${size}px Arial, 'Noto Sans', sans-serif`;this.ctx.fillStyle=color;}
    wrap(raw,width,size=14,bold=false){
      this.style(size,bold);
      const out=[];
      for(const para of str(raw).split(/\r?\n/)){
        if(!para.trim()){out.push('');continue;}
        let line='';
        const tokens=para.trim().split(/\s+/u);
        for(let part of tokens){
          // Break links or other long unspaced strings without clipping.
          if(this.ctx.measureText(part).width>width){
            if(line){out.push(line);line='';}
            let chunk='';for(const ch of part){if(chunk&&this.ctx.measureText(chunk+ch).width>width){out.push(chunk);chunk=ch;}else chunk+=ch;}
            part=chunk;
          }
          const combined=line?`${line} ${part}`:part;
          if(line&&this.ctx.measureText(combined).width>width){out.push(line);line=part;}else line=combined;
        }
        if(line)out.push(line);
      }
      return out;
    }
    text(raw,{size=14,bold=false,color=colors.ink,gap=7,line=21,indent=0}={}){
      const lines=this.wrap(raw,RIGHT-LEFT-indent,size,bold);
      if(!lines.length)return;
      this.style(size,bold,color);
      for(const l of lines){this.ensure(line);this.style(size,bold,color);if(l)this.ctx.fillText(l,LEFT+indent,this.y);this.y+=line;}
      this.y+=gap;
    }
    heading(title,number=''){
      this.ensure(100);this.y+=23;
      this.rule(this.y,2,colors.ink);this.y+=29;
      if(number)this.text(number,{size:11,bold:true,color:colors.blue,gap:3,line:16});
      this.text(title,{size:21,bold:true,gap:16,line:28});
    }
    sub(title){this.ensure(65);this.y+=10;this.text(title,{size:16,bold:true,gap:11,line:24});}
    small(label,val){
      if(!str(val).trim())return;
      this.ensure(48);
      this.text(label.toUpperCase(),{size:10,bold:true,color:colors.muted,gap:2,line:14});
      this.text(val,{size:12,color:colors.ink,gap:9,line:18});
    }
    async build(){
      const s=this.s,m=this.m;
      this.text('RESEARCH LAB REPORT',{size:11,bold:true,color:colors.blue,gap:8,line:17});
      this.text('Article Dissection',{size:32,bold:true,line:40,gap:8});
      this.text('LAB 6    |    2026',{size:13,color:colors.muted,gap:30});
      this.rule(this.y,1,colors.faint);this.y+=20;
      this.small('Students',[s.name1,s.name2,s.name3].filter(Boolean).join(' / '));
      this.small('Date',new Date().toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'}));
      this.small('Final project topic',s.topic);
      this.heading('Article selection','01');
      this.small('Article title',s.articleTitle);
      this.small('APA reference',s.reference);
      this.small('DOI',s.doi);
      this.small('Article URL',s.articleUrl);
      this.small('Keywords',s.keywords);
      for(const [i,d] of m.defs.entries()){
        if(!d.fields)continue;
        this.heading(d.title,String(i+1).padStart(2,'0'));
        for(const f of d.fields){
          if(d.fields.length>1)this.sub(f.label);
          this.text(s.answer?.[f.key]||'No answer',{line:21});
        }
      }
      this.heading('Glossary','07');
      s.glossary.forEach((g,i)=>{
        this.sub(`${String(i+1).padStart(2,'0')}. ${g.term}`);
        this.text(g.definition,{line:21});
        this.small('Source / example',g.source);
      });
      this.ensure(142);this.y+=15;this.rule(this.y,1,colors.faint);this.y+=26;this.text('Submission record',{size:15,bold:true,gap:12,line:23});
      const pastes=Math.max(0,Number(s.pastes)||0);
      this.small('Blocked paste attempts (recorded locally)',String(pastes));
      this.small('Recorded deduction (subject to instructor review)',`${Math.min(pastes*50,100)} points`);
      this.pages.forEach((canvas,index)=>{
        const c=canvas.getContext('2d');c.save();c.fillStyle=colors.faint;c.fillRect(LEFT,FOOT-16,RIGHT-LEFT,1);
        c.font='11px Arial, sans-serif';c.fillStyle=colors.muted;c.fillText('LING3306  /  LAB 6',LEFT,FOOT);
        c.textAlign='right';c.fillText(`${index+1} / ${this.pages.length}`,RIGHT,FOOT);c.restore();
      });
      return createPDF(this.pages.map(canvas=>canvas.toDataURL('image/jpeg',.78)));
    }
  }
  window.CL6Pdf={build:async(state,meta)=>new Report(state,meta).build()};
})();
