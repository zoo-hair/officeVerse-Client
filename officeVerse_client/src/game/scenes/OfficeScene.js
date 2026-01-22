import * as Phaser from 'https://cdn.jsdelivr.net/npm/phaser@3.60.0/dist/phaser.esm.js';
import { connectMovement, sendMovement } from '../../network/MovementSocket.js';
import { initChat } from '../../network/ChatModule.js';

export default class OfficeScene extends Phaser.Scene {
    constructor() {
        super('OfficeScene');
        this.otherPlayers = {};
    }

    init(data) {
        this.myPlayerName = data?.name || 'Player';
        this.myPlayerId = data?.id || Math.floor(Math.random() * 100000);
        this.myPlayerSkin = data?.skin || 0xffffff;
    }

    preload() {
        this.load.tilemapTiledJSON('office_map', 'assets/maps/office_map.json');

        this.load.image('office_tileset', 'assets/tilesets/office_tileset.png');
        this.load.image('office_tileset2', 'assets/tilesets/office_tileset2.png');

        this.load.spritesheet('Owlet_Monster_Walk', 'assets/sprites/Owlet_Monster_Walk_6.png', {
            frameWidth: 32,
            frameHeight: 32
        });

        this.load.spritesheet('Owlet_Monster_Idle', 'assets/sprites/Owlet_Monster_Idle_4.png', {
            frameWidth: 32,
            frameHeight: 32
        });
    }

    create() {
        /* ---------------- CHAT ---------------- */
        initChat(this.myPlayerId);

        /* ---------------- MAP ---------------- */
        const map = this.make.tilemap({ key: 'office_map' });

        const tileset1 = map.addTilesetImage('office_tileset', 'office_tileset');
        const tileset2 = map.addTilesetImage('office_tileset2', 'office_tileset2');

        const floor = map.createLayer('floor', [tileset1, tileset2], 0, 0);
        const wall = map.createLayer('wall', [tileset1, tileset2], 0, 0);
        const furniture = map.createLayer('furniture', [tileset1, tileset2], 0, 0);
        const collision = map.createLayer('collision', [tileset1, tileset2], 0, 0);

        collision.setCollisionByProperty({ collides: true });
        collision.setVisible(false);
        //this.physics.add.collider(this.player, collisionLayer);

        /* ---------------- PLAYER ---------------- */
        this.player = this.physics.add.sprite(64, 64, 'Owlet_Monster_Idle', 0);
        this.player.setScale(1.25);
        this.player.setTint(this.myPlayerSkin);

        // TOP-DOWN SETTINGS (CRITICAL)
        this.player.body.setAllowGravity(false);
        this.player.body.setCollideWorldBounds(false);
        this.player.body.setSize(20, 20);
        this.player.body.setOffset(6, 10);

        this.physics.add.collider(this.player, collision);

        /* ---------------- CAMERA ---------------- */
        this.cameras.main.startFollow(this.player);
        this.cameras.main.setBounds(0, 0, map.widthInPixels, map.heightInPixels);

        /* ---------------- UI IGNORE ---------------- */
        this.scene.get('UIScene')?.cameras.main.ignore([
            floor,
            wall,
            furniture,
            collision
        ]);

        /* ---------------- NAME TAG ---------------- */
        this.playerNameText = this.add.text(this.player.x, this.player.y - 40, this.myPlayerName, {
            font: '14px Arial',
            fill: '#ffffff',
            stroke: '#000000',
            strokeThickness: 3
        }).setOrigin(0.5);

        /* ---------------- INPUT ---------------- */
        this.cursors = this.input.keyboard.createCursorKeys();

        /* ---------------- ANIMATIONS ---------------- */
        this.createAnimations();
        this.player.play('idle');

        /* ---------------- NETWORK ---------------- */
        connectMovement(this, data => this.handleNetwork(data));

        setInterval(() => {
            if (!this.player.body) return;
            sendMovement(
                `${this.myPlayerId}:${Math.round(this.player.x)}:${Math.round(this.player.y)}:${this.myPlayerName}:${this.myPlayerSkin}`
            );
        }, 1000);
    }

    createAnimations() {
        this.anims.create({
            key: 'walk',
            frames: this.anims.generateFrameNumbers('Owlet_Monster_Walk', { start: 0, end: 5 }),
            frameRate: 10,
            repeat: -1
        });

        this.anims.create({
            key: 'idle',
            frames: this.anims.generateFrameNumbers('Owlet_Monster_Idle', { start: 0, end: 3 }),
            frameRate: 4,
            repeat: -1
        });
    }

    update() {
        const speed = 125;
        const body = this.player.body;

        body.setVelocity(0);

        let moving = false;

        if (this.cursors.left.isDown) {
            body.setVelocityX(-speed);
            this.player.setFlipX(true);
            moving = true;
        } else if (this.cursors.right.isDown) {
            body.setVelocityX(speed);
            this.player.setFlipX(false);
            moving = true;
        }

        if (this.cursors.up.isDown) {
            body.setVelocityY(-speed);
            moving = true;
        } else if (this.cursors.down.isDown) {
            body.setVelocityY(speed);
            moving = true;
        }

        if (moving) {
            this.player.play('walk', true);
        } else {
            this.player.play('idle', true);
        }

        this.player.setDepth(this.player.y);
        this.playerNameText.setPosition(this.player.x, this.player.y - 40);
        this.playerNameText.setDepth(this.player.y + 1000);
    }

    handleNetwork(data) {
        const parts = data.split(':');
        if (parts[0] !== 'Broadcast') return;

        const id = Number(parts[1]);
        if (id === this.myPlayerId) return;

        const x = Number(parts[2]);
        const y = Number(parts[3]);
        const name = parts[4] || 'Player';
        const skin = Number(parts[5]) || 0xffffff;

        if (!this.otherPlayers[id]) {
            const sprite = this.physics.add.sprite(x, y, 'Owlet_Monster_Idle');
            sprite.body.setAllowGravity(false);
            sprite.setTint(skin);

            const label = this.add.text(x, y - 40, name, {
                font: '14px Arial',
                fill: '#fff',
                stroke: '#000',
                strokeThickness: 3
            }).setOrigin(0.5);

            this.otherPlayers[id] = { sprite, label };
        } else {
            this.otherPlayers[id].sprite.setPosition(x, y);
            this.otherPlayers[id].label.setPosition(x, y - 40);
        }
    }
}
