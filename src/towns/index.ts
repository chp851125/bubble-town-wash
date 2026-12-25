import type {TownDef} from '../core/town'
import {FLOWER_TOWN} from './flower'
import {HARBOR_TOWN} from './harbor'
import {SNOW_TOWN} from './snow'

/** 依解鎖順序排列；洗完前一座才會解鎖下一座。 */
export const TOWNS: readonly TownDef[] = [FLOWER_TOWN, HARBOR_TOWN, SNOW_TOWN]

export const findTown = (id: string) => TOWNS.find(t => t.id === id)
