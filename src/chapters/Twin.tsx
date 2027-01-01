import { useLayoutEffect, useMemo, useRef } from 'react'
import { Vector3 } from 'three'
import type { ReplayData } from '../data/replay'
import { armPose } from './armPose'
import { HERO_DELAY } from './heroLoop'

export type View = 'split' | 'overlay' | 'top' | 'guide' | 'tour'
type Point = [number, number]

// Joint positions in world space, including the mean of the outermost 4 mm
// of vertices on each jaw mesh in its own local frame (metres).
function tracks(r: ReplayData) {
  const arm = armPose(r.rig)
  const sample = (rows: number[][], jaw: number[]) => rows.map((angles, i) => {
    arm.setPose(angles, jaw[i])
    arm.base.updateMatrixWorld()
    return arm.joints.flatMap(({body}, j) => {
      const pivot = new Vector3().setFromMatrixPosition(body.matrixWorld)
      if (j < 4) return [pivot]
      const tip = j === 4 ? new Vector3(.01033,-.10492,0) : new Vector3(-.00992,-.08052,0)
      return [pivot, tip.applyMatrix4(body.matrixWorld)]
    })
  })
  const sim = r.sim_by_delay[HERO_DELAY]
  return [sample(r.real_deg,r.real_jaw_deg), sample(sim.deg,sim.jaw_deg)]
}

export function Twin({r,frame,view,label}: {r:ReplayData;frame:number;view:View;label:string}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const poses = useMemo(() => tracks(r),[r])
  useLayoutEffect(() => {
    const c = canvas.current!.getContext('2d')!
    c.setTransform(2,0,0,2,0,0)
    c.clearRect(0,0,720,340)
    c.lineCap = c.lineJoin = 'round'
    const split = view==='split', guide = view==='guide', top = view==='top'
    const scale = split ? .81 : top ? 1.15 : 1.04
    const ink = '#132741', paper = '#e2f4ff'
    function path(points:Point[], color:string, width:number) {
      c.beginPath()
      points.forEach(([x,y],i)=>i ? c.lineTo(x,y) : c.moveTo(x,y))
      c.strokeStyle=color
      c.lineWidth=width
      c.stroke()
    }
    function dot([x,y]:Point, radius:number, color:string) {
      c.beginPath()
      c.arc(x,y,radius*scale,0,Math.PI*2)
      c.fillStyle=color
      c.fill()
    }
    if (split) path([[360,6],[360,330]],'#7896b66b',1.6)
    for (const [i,track] of poses.entries()) {
      if (i && guide) break
      const color = i ? '#ff852b' : '#428aff'
      const anchor = split ? 76+360*i : 247
      const project = ({x,y,z}:Vector3):Point => top
        ? [198-y*1370,126-x*1370]
        : [anchor+(-y*.91+x*.415)*1000*scale,298+(-z*.98+(x*.91+y*.415)*.18)*1000*scale]
      const [a,b,d,e,f,g,h,j] = track[frame].map(project)
      c.globalAlpha=.55
      path(track.slice(Math.max(0,frame-42),frame+1).map(p=>project(p[5])),color,3)
      c.globalAlpha=i && !split ? .68 : 1
      if (!top) {
        path([[a[0]-60*scale,a[1]+17*scale],[a[0]+252*scale,a[1]+17*scale]],'#829ab5',1.5)
        path([[a[0]-33*scale,a[1]],[a[0]+33*scale,a[1]]],ink,28*scale)
        path([[a[0]-32*scale,a[1]],[a[0]+32*scale,a[1]]],color,19*scale)
      }
      function link(u:Point,v:Point,width:number) {
        path([u,v],ink,(width+5)*scale)
        path([u,v],color,width*scale)
        path([u,v],paper,width*.22*scale)
      }
      link(a,b,32); link(b,d,22); link(d,e,20); link(e,f,17); link(f,h,13)
      for (const p of [a,b,d,e,f]) {
        dot(p,15,ink); dot(p,12,color); dot(p,7,paper); dot(p,4,ink)
      }
      for (const [u,v] of [[f,g],[h,j]]) {
        path([u,v],ink,8*scale)
        path([u,v],color,4*scale)
        dot(u,5,ink)
      }
      if (guide) {
        const [x,y] = e
        path([[x-11,y],[x+11,y]],paper,42)
        path([[x-11,y],[x+11,y]],ink,36)
        for (const offset of [-9,9]) {
          const eye = x+offset+3*Math.sin(frame*.04)
          path([[eye,y-3],[eye,y+(frame%97<3?-3:4)]],'#6bf0dc',5)
        }
      }
      c.globalAlpha=1
    }
  },[poses,frame,view])
  return <canvas ref={canvas} className="twin" width="1440" height="680" role="img" data-ready="true" aria-label={label}/>
}
