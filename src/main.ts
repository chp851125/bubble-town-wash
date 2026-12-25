import Phaser from 'phaser'
import {WorldScene} from './render/worldScene'
import './ui/style.css'

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#8fbb60',
  scale: {mode: Phaser.Scale.RESIZE, width: '100%', height: '100%'},
  disableContextMenu: true,
  scene: WorldScene
})
