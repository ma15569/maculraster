/**
 * WorldGridConverter.js
 * Porting di org.openjump.core.rasterimage.converter.WorldGridConverter
 * Converte tra coordinate mondo (CRS) e indici griglia (col, row).
 */
export class WorldGridConverter {
  /**
   * @param {import('../core/RasterGrid.js').RasterGrid} grid
   */
  constructor(grid) {
    this.grid = grid;
    this.env = grid.envelope;
    this.nx = grid.width;
    this.ny = grid.height;
    this.dx = (this.env.maxX - this.env.minX) / this.nx;
    this.dy = (this.env.maxY - this.env.minY) / this.ny;
  }

  /**
   * Coordinate griglia (col, row) -> centro cella in coordinate mondo {x, y}.
   * @param {number} col
   * @param {number} row
   * @returns {{x: number, y: number}}
   */
  getWorldCoordsFromGridCoords(col, row) {
    return {
      x: this.env.minX + (col + 0.5) * this.dx,
      y: this.env.maxY - (row + 0.5) * this.dy,
    };
  }

  /**
   * Coordinate mondo (x, y) -> indici griglia interi {x: col, y: row}.
   * @param {number} worldX
   * @param {number} worldY
   * @returns {{x: number, y: number, col: number, row: number}}
   */
  getGridCoordsFromWorldCoords(worldX, worldY) {
    const col = Math.floor((worldX - this.env.minX) / this.dx);
    const row = Math.floor((this.env.maxY - worldY) / this.dy);
    return { x: col, y: row, col, row };
  }

  /**
   * Verifica se le coordinate mondo ricadono dentro l'inviluppo del raster.
   * @param {number} worldX
   * @param {number} worldY
   * @returns {boolean}
   */
  isInsideExtent(worldX, worldY) {
    return (
      worldX >= this.env.minX &&
      worldX <= this.env.maxX &&
      worldY >= this.env.minY &&
      worldY <= this.env.maxY
    );
  }
}

export function getWorldCoordsFromGridCoords(grid, col, row) {
  return new WorldGridConverter(grid).getWorldCoordsFromGridCoords(col, row);
}

export function getGridCoordsFromWorldCoords(grid, worldX, worldY) {
  return new WorldGridConverter(grid).getGridCoordsFromWorldCoords(worldX, worldY);
}

export default WorldGridConverter;
