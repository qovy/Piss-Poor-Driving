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
    if (this.theme === 'rooftops') {
      // A plane with somewhere better to be, and bats.
      const x = wrap(t*14 - camera*.2, w+200)-100, y = 46 + 6*Math.sin(t*.1);
      sky.fillStyle(0x1b1838).fillEllipse(x,y,26,4).fillTriangle(x-3,y,x-11,y+7,x+3,y).fillTriangle(x-13,y,x-17,y-7,x-9,y);
      sky.fillStyle(0xff4a4a, t % 1.6 < .8 ? .95 : .25).fillCircle(x-2,y+3,1.4).fillStyle(0xffe9b0,.9).fillCircle(x+13,y,1.1);
      for (let i=0; i<7; i++) {
        const bx = wrap(w*.3 + i*61 + t*(16+i*2) - wind*.6, w+80)-40, by = 90 + 22*Math.sin(t*1.3+i*2) + i*9, f = 3*Math.sin(t*11+i);
        g.fillStyle(0x17122a,.9).fillTriangle(bx,by,bx-8,by-f-2,bx-3,by+2).fillTriangle(bx,by,bx+8,by-f-2,bx+3,by+2);
      }
      return;
    }
    if (this.theme === 'seabed') {
      for (const [i,p] of this.motes.entries()) {
        if (i < 34) {
          const x = wrap(p.x*(w+60)-wind*p.size, w+60)-30+5*Math.sin(t*1.7+i), y = wrap(p.y*420-t*34*p.size,420)-10;
          g.lineStyle(.8,0xdffffb,.5).strokeCircle(x,y,2.6*p.size).fillStyle(0xffffff,.55).fillCircle(x-p.size,y-p.size,.7);
        } else if (i < 52) {
          // One shoal, turning together.
          const x = wrap(w*.7 - t*20 - camera*.9 + p.x*90, w+160)-80, y = 96 + p.y*52 + 7*Math.sin(t*1.1+p.x*6), c = i%3 ? 0xffb347 : 0xff7a5a;
          sky.fillStyle(c,.9).fillEllipse(x,y,8,3.6).fillTriangle(x+3,y,x+7.5,y-2.6+Math.sin(t*12+i),x+7.5,y+2.6);
        }
      }
      return;
    }
    if (this.theme === 'kitchen') {
      // Dust in the sunlight, and one fly.
      for (const [i,p] of this.motes.entries()) if (i < 40) g.fillStyle(0xfff6df,.2+.2*Math.sin(t+i)).fillCircle(wrap(p.x*w-wind*.5*p.size+t*3,w), p.y*250+8*Math.sin(t*.5+i), 1.1*p.size);
      const x = w*.5+w*.32*Math.sin(t*.9)+14*Math.sin(t*7), y = 70+34*Math.sin(t*1.7)+8*Math.cos(t*9);
      g.fillStyle(0x201c22).fillEllipse(x,y,5,3.4).fillStyle(0xffffff,.45).fillEllipse(x-1.5,y-2.6,4,1.8+Math.sin(t*60)).fillEllipse(x+1.5,y-2.6,4,1.8-Math.sin(t*60));
      return;
    }
    if (this.theme === 'funfair') {
      // Balloons nobody held on to.
      for (let i=0; i<7; i++) {
        const x = wrap(i*137 + 12*Math.sin(t*.7+i) - camera*(.8+i*.1), w+60)-30, y = wrap(300-i*71-t*(9+i%3*3), 380)-40;
        const c = [0xff3b4a,0xffd23c,0x3aa0ff,0x5ad06a,0xc05af0,0xff8a3c,0xff7ac0][i]!;
        sky.lineStyle(.7,0xfff4e4,.7).lineBetween(x,y+8,x+2*Math.sin(t+i),y+24).fillStyle(c,.95).fillEllipse(x,y,12,15).fillStyle(0xffffff,.5).fillEllipse(x-3,y-3.5,2.6,4);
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
