// Osso do Rigby (esqueleto Unreal) -> osso Mixamo de onde vem o movimento.
// Ossos que não aparecem aqui (spine_02, spine_04, neck_02, metacarpos, orelhas, cabelo, rabo,
// rosto, IK) ficam com o repouso e acompanham o pai.
const P = 'mixamorig'
const dedos = {index: 'Index', middle: 'Middle', pinky: 'Pinky', thumb: 'Thumb'}

export const UE_PARA_MIXAMO = {
  pelvis: P + 'Hips',
  spine_01: P + 'Spine',
  spine_03: P + 'Spine1',
  spine_05: P + 'Spine2',
  neck_01: P + 'Neck',
  head: P + 'Head',
}
for (const [s, lado] of [['l', 'Left'], ['r', 'Right']]) {
  Object.assign(UE_PARA_MIXAMO, {
    ['clavicle_' + s]: P + lado + 'Shoulder',
    ['upperarm_' + s]: P + lado + 'Arm',
    ['lowerarm_' + s]: P + lado + 'ForeArm',
    ['hand_' + s]: P + lado + 'Hand',
    ['thigh_' + s]: P + lado + 'UpLeg',
    ['calf_' + s]: P + lado + 'Leg',
    ['foot_' + s]: P + lado + 'Foot',
    ['ball_' + s]: P + lado + 'ToeBase',
  })
  for (const [ue, mx] of Object.entries(dedos))
    for (const n of [1, 2, 3]) UE_PARA_MIXAMO[`${ue}_0${n}_${s}`] = `${P}${lado}Hand${mx}${n}`
}
