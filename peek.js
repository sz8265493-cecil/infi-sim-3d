// The western warehouse cuts this lane at x ≈ −2.35. Default facing is −Z.
// Strafe right 2.5″ to x = −1, then left 2.5″. This leaves 1″ in the first
// movement allowance, with no other enemies in sight or in the control zone.
export function setPeek(troops) {
  const positions = [
    [-11, 13], [-3.5, 13], [11, 13], [17.5, 16],
    [-3, -4.5], [10, -13], [-13, -12.5], [-18, -15.5]
  ]
  troops.forEach((u,i) => {
    const [x,y] = positions[u.id ?? i]
    Object.assign(u,{x,y})
  })
}
