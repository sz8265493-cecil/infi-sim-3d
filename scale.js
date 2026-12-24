export const sizes=[[25,3],[25,25],[25,40],[40,32],[55,32],[40,45],[40,55],[55,67],[70,70]]
export const widthOf=u=>(sizes[u?.s??2]||sizes[2])[0]/50.8
export const bodyHeight=u=>(sizes[u?.s??2]||sizes[2])[1]/25.4
export const reach=(a,b)=>widthOf(a)+widthOf(b)
export const roles=['底座','微型侦察机','步兵','侦察遥控机','重型遥控机','重装步兵','轻型机甲','重型机甲','超重机甲']
