import type Phaser from 'phaser';
import type { ThemeId } from './themes';
import { hash } from '../terrain/noise';

const wrap = (x: number, size: number) => ((x % size) + size) % size;
const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export class Weather {
  private sky: Phaser.GameObjects.Graphics;
  private air: Phaser.GameObjects.Graphics;
  private readonly motes = Array.from({length: 68}, (_, i) => ({
    x: .5 + .5 * hash(52, 0, i), y: .5 + .5 * hash(52, 1, i), size: .65 + .45 * hash(52, 2, i),
  }));
  constructor(scene: Phaser.Scene, private theme: ThemeId) {
    this.sky = scene.add.graphics().setDepth(.5);
    this.air = scene.add.graphics().setDepth(14);
  }

  draw(width: number, height: number, camera: number, seconds: number) {
    if (!height) return;
    const t = calm ? 0 : seconds, g = this.air.clear(), sky = this.sky.clear();
    const w = width * 400 / height;
    sky.setScale(height / 400);
    g.setScale(height / 400);
    const wind = camera * 2;
    if (this.theme === 'country' || this.theme === 'canyon') {
      if (this.theme === 'canyon') {
        for (let i=0; i<3; i++) {
          const x = wrap(.2*w + i*282 + t*2 - camera*.8, w+100)-50, y = 57 + i*22 + 4*Math.sin(t*.6+i);
          const r = [14,9,20][i]!;
          const color = [0xc34324,0x32617a,0xe99a35][i]!;
          sky.fillStyle(color,.94).fillEllipse(x,y,r*2,r*2.2).fillTriangle(x-r*.81,y+r*.63,x+r*.81,y+r*.63,x,y+r*1.65);
          sky.fillStyle(0xffe1a1,.88).fillEllipse(x,y,r*.94,r*2.18);
          sky.fillStyle(color,.95).fillEllipse(x,y,r*.36,r*2.18);
          sky.fillStyle(0x53362d).fillRect(x-r*.18,y+r*1.55,r*.36,r*.32);
        }
      }
      for (let i=0; i<6; i++) {
        const x = wrap(w*.64 + t*10 - wind + i*17, w+120)-60;
        const y = 68 + Math.abs(i-3)*7 + Math.sin(i*4+t)*4;
        const dy = Math.sin(5*t+i)*3-1;
        g.lineStyle(1.5,0x342a25,.72).lineBetween(x-5,y+dy,x,y).lineBetween(x,y,x+5,y+dy);
      }
      return;
    }
    if (this.theme === 'aurora') {
      for (let j=0;j<12;j++) {
        sky.lineStyle(6,j<6 ? 0x50efdb : 0x77ffb0,.025+j*.009).beginPath();
        for (let i=0;i<=80;i++) {
          const x=w*i/80;
          const y=18+Math.sin(x*.012+t*.35)*22+Math.sin(x*.019-t*.25+j*.09)*9+j*4;
          if (i) sky.lineTo(x,y); else sky.moveTo(x,y);
        }
        sky.strokePath();
      }
    }
    if (this.theme === 'moon') {
      for (let i=0;i<3;i++) {
        const x=wrap(i*347+120-t*135-camera*.35,w+550)-120;
        const y=12+i*28+.08*(w-x);
        sky.lineStyle(1,0xcedfff,.55).lineBetween(x,y,x+35,y-3).fillStyle(0xffffff,.8).fillCircle(x,y,1.3);
      }
      return;
    }
    for (const [i,p] of this.motes.entries()) {
      const x=wrap(p.x*(w+120)-wind*p.size-t*(this.theme==='desert'?65:9)*p.size,w+120)-60;
      if (this.theme==='bog') {
        const y=125+130*p.y+9*Math.sin(t+i);
        if (i<10) g.fillStyle(0xbbe9d9,.065).fillEllipse(x,y,230,22);
        const glow=.5+.38*Math.sin(t*2+i);
        g.fillStyle(0xc9ff52,glow*.17).fillCircle(x,y,5).fillStyle(0xfffe98,glow).fillCircle(x,y,1.4);
      } else if (this.theme==='volcano') {
        const y=wrap(p.y*300-t*29*p.size,300);
        g.fillStyle(0xff6332,.15).fillCircle(x,y,4*p.size).fillStyle(0xffbd5e,.83).fillCircle(x,y,1.25*p.size);
      } else if (this.theme==='desert') {
        const y=110+p.y*140+5*Math.sin(t+i);
        g.lineStyle(1.4,0xffebbd,.38).lineBetween(x,y,x+18*p.size,y-1);
      } else {
        const y=wrap(p.y*400+t*28*p.size,400);
        g.fillStyle(0xffffff,.75).fillCircle(x+5*Math.sin(i+t),y,p.size*1.45);
      }
    }
  }
}
