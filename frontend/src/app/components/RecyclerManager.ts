
export type RecyclerSlot = {
  slotId: number;
  itemIndex: number;
};

export class RecyclerManager {
  private poolSize: number;

  constructor(poolSize: number) {
    this.poolSize = poolSize;
  }

  getSlots(
    startIndex: number,
    totalItems: number
  ): RecyclerSlot[] {
    const activeCount = Math.min(
      this.poolSize,
      Math.max(0, totalItems - startIndex)
    );

    return Array.from(
      { length: activeCount },
      (_, slotIndex) => ({
        slotId: slotIndex,
        itemIndex: startIndex + slotIndex,
      })
    );
  }
}
