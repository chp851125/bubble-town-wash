import Phaser from 'phaser'
import {APP_TITLE} from './config/app'

class BootScene extends Phaser.Scene {
  create() {
    this.add
      .text(this.scale.width / 2, this.scale.height / 2, `${APP_TITLE}\n準備中`, {
        fontFamily: '"Microsoft JhengHei", "PingFang TC", sans-serif',
        fontSize: '36px',
        color: '#5a4636',
        align: 'center',
        padding: {y: 8}
      })
      .setOrigin(0.5)
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#c9e8b4',
  scale: {mode: Phaser.Scale.RESIZE, width: '100%', height: '100%'},
  scene: BootScene
})
