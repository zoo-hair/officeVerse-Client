// src/game/map/ZoneManager.js
export default class ZoneManager {
  constructor(scene, map) {
    this.scene = scene;
    this.map = map;
    this.zones = this.scene.physics.add.staticGroup();
    this.playerCurrentZones = new Set(); // Track which zones player is inside
  }

  createZones() {
    const zoneLayer = this.map.getObjectLayer('zone');
    if (!zoneLayer) return;

    zoneLayer.objects.forEach(obj => {
      const zone = this.scene.add.rectangle(
        obj.x + obj.width / 2,
        obj.y + obj.height / 2,
        obj.width,
        obj.height
      );

      this.scene.physics.add.existing(zone, true);
      zone.name = obj.name;          // meetingRoom, genAI, exit, gaming
      zone.id = obj.id || obj.name;  // use Tiled ID if available

      this.zones.add(zone);
    });

    return this.zones;
  }

  /**
   * Check which zones the player is currently inside
   * @param {Phaser.GameObjects.Sprite} player
   * @param {Object} callbacks - { onEnter: fn, onExit: fn }
   */
  checkPlayerZones(player, { onEnter = () => {}, onExit = () => {} } = {}) {
    this.zones.getChildren().forEach(zone => {
      const bounds = zone.getBounds();
      const inside = Phaser.Geom.Rectangle.Contains(bounds, player.x, player.y);

      if (inside && !this.playerCurrentZones.has(zone.id)) {
        this.playerCurrentZones.add(zone.id);
        onEnter(zone);
      }

      if (!inside && this.playerCurrentZones.has(zone.id)) {
        this.playerCurrentZones.delete(zone.id);
        onExit(zone);
      }
    });
  }

  /**
   * Force exit a specific zone without moving player
   */
  forceExitZone(zoneName) {
    const zone = this.zones.getChildren().find(z => z.name === zoneName);
    if (zone && this.playerCurrentZones.has(zone.id)) {
      this.playerCurrentZones.delete(zone.id);
      return zone; // return zone info so you can trigger server logic
    }
    return null;
  }

  /**
   * Get current zones player is in
   */
  getCurrentZones() {
    return Array.from(this.playerCurrentZones);
  }
}
