import { TILE_TINTS } from "@/app/lib/palette";

import styles from "./TileField.module.css";

const SHEET_TILES = 4;

export function TileSheet() {
  const cells = [];
  for (let row = 0; row < SHEET_TILES; row++) {
    for (let col = 0; col < SHEET_TILES; col++) {
      const color = TILE_TINTS[(row % 3) * 3 + (col % 3)];
      cells.push(<div key={`${row}-${col}`} style={{ background: color }} />);
    }
  }
  return (
    <div className={styles.paint} data-sheet="" aria-hidden>
      <div className={styles.sheet}>{cells}</div>
    </div>
  );
}

export function TileField() {
  return <div className={styles.field} aria-hidden />;
}
