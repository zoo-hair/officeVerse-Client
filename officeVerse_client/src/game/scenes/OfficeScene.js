import * as Phaser from 'https://cdn.jsdelivr.net/npm/phaser@3.60.0/dist/phaser.esm.js';
import { connectMovement, sendMovement } from '../../network/MovementSocket.js';
import { initChat } from '../../network/ChatModule.js';
//import ZoneManager from '../map/ZoneManager.js';
//import ZoneSocket from '..ZoneSocket.js';

export default class OfficeScene extends Phaser.Scene {
    constructor() {
        super('OfficeScene');
        this.otherPlayers = {};
        this.characterConfigs = {
            owlet: {
                walk: 'Owlet_Monster_Walk',
                idle: 'Owlet_Monster_Idle'
            },
            dude: {
                walk: 'Dude_Monster_Walk',
                idle: 'Dude_Monster_Idle'
            },
            pink: {
                walk: 'Pink_Monster_Walk',
                idle: 'Pink_Monster_Idle'
            }
        };
    }

    init(data) {
        this.myPlayerName = data?.name || 'Player';
        this.myPlayerId = data?.id || Math.floor(Math.random() * 100000);
        this.myPlayerSkin = data?.skin || 0xffffff;
        // new 
        this.myPlayerCharacter = data?.character || 'owlet';

        console.log('Parsed values:', {
            name: this.myPlayerName,
            id: this.myPlayerId,
            skin: this.myPlayerSkin,
            character: this.myPlayerCharacter
        }); // Debug log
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

        // Try to load Dude Monster (optional - will use Owlet as fallback)
        this.load.on('loaderror', (file) => {
            console.log('Failed to load:', file.key);
        });

        // Dude Monster
        this.load.spritesheet('Dude_Monster_Walk', 'assets/sprites/Dude_Monster_Walk_6.png', {
            frameWidth: 32,
            frameHeight: 32
        });
        this.load.spritesheet('Dude_Monster_Idle', 'assets/sprites/Dude_Monster_Idle_4.png', {
            frameWidth: 32,
            frameHeight: 32
        });

        // Pink Monster
        this.load.spritesheet('Pink_Monster_Walk', 'assets/sprites/Pink_Monster_Walk_6.png', {
            frameWidth: 32,
            frameHeight: 32
        });
        this.load.spritesheet('Pink_Monster_Idle', 'assets/sprites/Pink_Monster_Idle_4.png', {
            frameWidth: 32,
            frameHeight: 32
        });
    }

    create() {

        // Update character configs based on what actually loaded
        if (this.textures.exists('Dude_Monster_Walk')) {
            this.characterConfigs.dude = {
                walk: 'Dude_Monster_Walk',
                idle: 'Dude_Monster_Idle'
            };
        }
        if (this.textures.exists('Pink_Monster_Walk')) {
            this.characterConfigs.pink = {
                walk: 'Pink_Monster_Walk',
                idle: 'Pink_Monster_Idle'
            };
        }

        console.log('Character configs:', this.characterConfigs); // Debug log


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
        // Use selected character's idle sprite
        const idleSprite = this.characterConfigs[this.myPlayerCharacter].idle;
        console.log('Using idle sprite:', idleSprite); // Debug log
        // Create player sprite
        this.player = this.physics.add.sprite(64, 64, idleSprite, 0);
        this.player.setScale(1.25);
        this.player.setTint(this.myPlayerSkin);
        // Assign character type for future reference
        this.player.characterType = this.myPlayerCharacter;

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
            font: '14px Lucida Console',
            fill: '#ffffff',
            stroke: '#000000',
            strokeThickness: 3
        }).setOrigin(0.5);

        /* ---------------- INPUT ---------------- */
        this.cursors = this.input.keyboard.createCursorKeys();

        /* ---------------- ANIMATIONS ---------------- */
        this.createAnimations();
        // Play idle animation based on selected character
        this.player.play(`${this.myPlayerCharacter}_idle`);

        /* ---------------- NETWORK ---------------- */
        connectMovement(this, data => this.handleNetwork(data));

        setInterval(() => {
            if (!this.player.body) return;
            // Send character type along with other data
            sendMovement(
                `${this.myPlayerId}:${Math.round(this.player.x)}:${Math.round(this.player.y)}:${this.myPlayerName}:${this.myPlayerSkin}:${this.myPlayerCharacter}`
            );
        }, 1000);

        /*
        /* ---------------- ZONES ---------------- */
     //   this.playerCurrentZones = new Set();
     //   this.zones = {};
     //   const zoneObjects = map.getObjectLayer('zone'); // Make sure layer is named "zone" in Tiled

     //   zoneObjects.objects.forEach(obj => {
     //       const { name, x, y, width, height } = obj;
     //       if (!name) return;

       //     const zone = this.add.zone(x + width / 2, y + height / 2, width, height);
         //   this.physics.world.enable(zone);
           // zone.body.setAllowGravity(false);
          //  zone.body.setImmovable(true);

            //this.zones[name] = zone;

            // Optional: debug graphics
           // const g = this.add.graphics();
           // g.lineStyle(2, 0xff0000, 0.5);
           // g.strokeRect(zone.x - width/2, zone.y - height/2, width, height);
       // }); 
    
    }

    createAnimations() {
        // Create animations for all characters
        Object.keys(this.characterConfigs).forEach(charKey => {
            const config = this.characterConfigs[charKey];
            
            // Only create animations if textures exist
            if (!this.textures.exists(config.walk) || !this.textures.exists(config.idle)) {
                console.log(`Skipping animations for ${charKey} - textures not found`);
                return;
            }

            // Walk animation
            if (!this.anims.exists(`${charKey}_walk`)) {
                this.anims.create({
                    key: `${charKey}_walk`,
                    frames: this.anims.generateFrameNumbers(config.walk, { start: 0, end: 5 }),
                    frameRate: 10,
                    repeat: -1
                });
            }

            // Idle animation
            if (!this.anims.exists(`${charKey}_idle`)) {
                this.anims.create({
                    key: `${charKey}_idle`,
                    frames: this.anims.generateFrameNumbers(config.idle, { start: 0, end: 3 }),
                    frameRate: 4,
                    repeat: -1
                });
            }
        });
    }

    update() {
        const speed = 125;
        const body = this.player.body;
        const char = this.player.characterType;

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

        const animKey = moving ? `${char}_walk` : `${char}_idle`;

        // Only change animation if it's not already playing
        if (this.player.anims.currentAnim?.key !== animKey) {
            this.player.play(animKey);
        }

        this.player.setDepth(this.player.y);
        this.playerNameText.setPosition(this.player.x, this.player.y - 40);
        this.playerNameText.setDepth(this.player.y + 1000);

    //     /* ---------------- ZONE DETECTION ---------------- */
    //    Object.entries(this.zones).forEach(([zoneName, zone]) => {
    //        const overlapping = Phaser.Geom.Intersects.RectangleToRectangle(
    //            this.player.getBounds(),
    //            zone.getBounds()
    //        );

    //        if (overlapping && !this.playerCurrentZones.has(zoneName)) {
    //            this.playerCurrentZones.add(zoneName);
    //            console.log('Entered zone:', zoneName);
    //            this.handleEnterZone(zoneName);
    //        } else if (!overlapping && this.playerCurrentZones.has(zoneName)) {
    //            this.playerCurrentZones.delete(zoneName);
    //            console.log('Exited zone:', zoneName);
    //            this.handleExitZone(zoneName);
    //        }
    //    });
    }

    // handleEnterZone(zoneName) {
    //    switch(zoneName) {
    //        case 'meetingRoom': console.log('You can start a meeting here'); break;
    //        case 'genAI': console.log('You can interact with AI here'); break;
    //        case 'gaming': console.log('You can play games here'); break;
    //        case 'exit': console.log('Exit zone - maybe trigger map change'); break;
    //    }
    // }

    //handleExitZone(zoneName) {
    //    console.log('Left zone:', zoneName);
    //}

    handleNetwork(data) {
        const parts = data.split(':');
        if (parts[0] !== 'Broadcast') return;

        const id = Number(parts[1]);
        if (id === this.myPlayerId) return;

        const x = Number(parts[2]);
        const y = Number(parts[3]);
        const name = parts[4] || 'Player';
        const skin = Number(parts[5]) || 0xffffff;
        // new
        const character = parts[6] || 'owlet';

        if (!this.otherPlayers[id]) {
            // New player joined
            const idleSprite = this.characterConfigs[character]?.idle || 'Owlet_Monster_Idle';
            const sprite = this.physics.add.sprite(x, y, idleSprite);
            sprite.body.setAllowGravity(false);
            sprite.setTint(skin);
            // Assign character type for future reference
            sprite.characterType = character;

            sprite.play(`${character}_idle`);

            const label = this.add.text(x, y - 40, name, {
                font: '14px Lucida Console',
                fill: '#fff',
                stroke: '#000',
                strokeThickness: 3
            }).setOrigin(0.5);

            this.otherPlayers[id] = { sprite, label };
        } else {

            // Existing player - update position
        const other = this.otherPlayers[id];
        const sprite = other.sprite;

        // Detect movement
        const moving =
            Math.abs(sprite.x - x) > 1 ||
            Math.abs(sprite.y - y) > 1;

        sprite.setPosition(x, y);
        other.label.setPosition(x, y - 40);

        const animKey = moving
            ? `${sprite.characterType}_walk`
            : `${sprite.characterType}_idle`;

        // Prevent animation spam
        if (sprite.anims.currentAnim?.key !== animKey) {
            sprite.play(animKey);
        }
            
        }
    }
}
