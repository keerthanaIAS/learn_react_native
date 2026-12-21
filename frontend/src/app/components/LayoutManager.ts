
export class LayoutManager {
    private heights: number[] = [];
    private tree: number[] = [];
    private estimatedHeight: number;
    private totalItems: number;

    constructor(
        totalItems: number,
        estimatedHeight = 75
    ) {
        this.totalItems = totalItems;
        this.estimatedHeight = estimatedHeight;

        this.heights = Array(totalItems).fill(estimatedHeight);
        this.tree = Array(totalItems + 1).fill(0);

        this.buildTree();
    }

    private buildTree() {
        for (let i = 0; i < this.totalItems; i++) {
            this.add(i, this.heights[i]);
        }
    }

    // Fenwick Tree update: O(log n)
    private add(index: number, delta: number) {
        let i = index + 1;

        while (i <= this.totalItems) {
            this.tree[i] += delta;
            i += i & -i;
        }
    }

    // Update measured row height
    setHeight(index: number, height: number) {
        if (
            index < 0 ||
            index >= this.totalItems ||
            height <= 0
        ) {
            return;
        }

        const oldHeight = this.heights[index];
        const delta = height - oldHeight;

        if (delta === 0) {
            return;
        }

        this.heights[index] = height;
        this.add(index, delta);
    }

    getHeight(index: number): number {
        return this.heights[index] ?? this.estimatedHeight;
    }

    // Prefix sum: total height before index
    getOffset(index: number): number {
        let sum = 0;
        let i = Math.min(
            Math.max(index, 0),
            this.totalItems
        );

        while (i > 0) {
            sum += this.tree[i];
            i -= i & -i;
        }

        return sum;
    }

    getTotalHeight(): number {
        return this.getOffset(this.totalItems);
    }

    // Find row containing scroll offset: O(log n)
    findItemAtOffset(offset: number): number {
        if (this.totalItems === 0) {
            return 0;
        }

        const target = Math.max(0, offset);

        let index = 0;
        let sum = 0;
        let bit = 1;

        while (bit * 2 <= this.totalItems) {
            bit *= 2;
        }

        while (bit > 0) {
            const next = index + bit;

            if (
                next <= this.totalItems &&
                sum + this.tree[next] <= target
            ) {
                sum += this.tree[next];
                index = next;
            }

            bit = Math.floor(bit / 2);
        }

        return Math.min(
            index,
            this.totalItems - 1
        );
    }
}
