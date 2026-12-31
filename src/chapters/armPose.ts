import { Group, Quaternion, Vector3 } from 'three'
import type { ReplayData } from '../data/replay'

/** MJCF local body orientation, followed by the hinge rotation in that body's frame. */
export function armPose(rig: ReplayData['rig']) {
  const base = new Group()
  let parent = base
  const joints = rig.map(({ name, position, wxyz: [w, x, y, z], axis, offset, sign }) => {
    const body = new Group()
    body.name = name
    body.position.fromArray(position)
    parent.add(body)
    parent = body
    return { body, rest: new Quaternion(x, y, z, w), axis: new Vector3().fromArray(axis), offset, sign }
  })
  function setPose(deg: number[], jaw: number) {
    joints.forEach(({ body, rest, axis, offset, sign }, i) => {
      const angle = sign * (i === 5 ? jaw : deg[i]) * Math.PI / 180 + offset
      body.quaternion.setFromAxisAngle(axis, angle).premultiply(rest)
    })
  }
  return { base, joints, setPose }
}
