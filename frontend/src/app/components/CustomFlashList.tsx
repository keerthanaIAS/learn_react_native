
import React, {
    useState,
    useRef,
    useCallback,
    useMemo,
} from 'react';

import {
    ScrollView,
    View,
    NativeSyntheticEvent,
    NativeScrollEvent,
    LayoutChangeEvent,
} from 'react-native';

import { LayoutManager } from './LayoutManager';

type CustomFlashListProps<T> = {
    data: T[];
    renderItem: (item: T, index: number) => React.ReactNode;
    keyExtractor: (item: T, index: number) => string;
    estimatedItemHeight?: number;
    buffer?: number;
};

type ScrollMetrics = {
    offset: number;
    velocity: number;
};

export default function CustomFlashList<T>({
    data,
    renderItem,
    keyExtractor,
    estimatedItemHeight = 75,
    buffer = 5,
}: CustomFlashListProps<T>) {
    const [viewportHeight, setViewportHeight] = useState(0);

    const [scrollMetrics, setScrollMetrics] =
        useState<ScrollMetrics>({
            offset: 0,
            velocity: 0,
        });

    const [, forceUpdate] = useState(0);

    // Create layout manager for current data size
    const layout = useMemo(
        () => new LayoutManager(
            data.length,
            estimatedItemHeight
        ),
        [data.length, estimatedItemHeight]
    );

    // Previous scroll measurement
    const previousScrollRef = useRef({
        offset: 0,
        time: Date.now(),
    });

    const scrollOffset = scrollMetrics.offset;
    const velocity = scrollMetrics.velocity;

    // Stage 6: Fast visible row lookup
    const firstVisibleIndex =
        layout.findItemAtOffset(scrollOffset);

    const visibleCount = Math.ceil(
        viewportHeight / estimatedItemHeight
    );

    // Stage 7: Adaptive directional buffer
    const speed = Math.abs(velocity);

    const adaptiveExtraBuffer = Math.min(
        20,
        Math.ceil(speed / 100)
    );

    const aheadBuffer = buffer + adaptiveExtraBuffer;
    const behindBuffer = buffer;

    let startIndex: number;
    let endIndex: number;

    if (velocity > 0) {
        // Scrolling down
        startIndex = Math.max(
            0,
            firstVisibleIndex - behindBuffer
        );

        endIndex = Math.min(
            data.length,
            firstVisibleIndex + visibleCount + aheadBuffer
        );
    } else if (velocity < 0) {
        // Scrolling up
        startIndex = Math.max(
            0,
            firstVisibleIndex - aheadBuffer
        );

        endIndex = Math.min(
            data.length,
            firstVisibleIndex + visibleCount + behindBuffer
        );
    } else {
        // At rest: balanced buffer
        startIndex = Math.max(
            0,
            firstVisibleIndex - buffer
        );

        endIndex = Math.min(
            data.length,
            firstVisibleIndex + visibleCount + buffer
        );
    }

    // Calculate scroll velocity
    const handleScroll = useCallback(
        (
            event: NativeSyntheticEvent<NativeScrollEvent>
        ) => {
            const currentOffset =
                event.nativeEvent.contentOffset.y;

            const currentTime = Date.now();

            const previous = previousScrollRef.current;

            const distance =
                currentOffset - previous.offset;

            const timeDifference =
                currentTime - previous.time;

            const currentVelocity =
                timeDifference > 0
                    ? (distance / timeDifference) * 1000
                    : 0;

            previousScrollRef.current = {
                offset: currentOffset,
                time: currentTime,
            };

            setScrollMetrics({
                offset: currentOffset,
                velocity: currentVelocity,
            });
        },
        []
    );

    // Measure viewport
    const handleLayout = useCallback(
        (event: LayoutChangeEvent) => {
            setViewportHeight(
                event.nativeEvent.layout.height
            );
        },
        []
    );

    // Update row height
    const handleItemLayout = useCallback(
        (index: number, height: number) => {
            const previousHeight =
                layout.getHeight(index);

            if (
                Math.abs(previousHeight - height) < 1
            ) {
                return;
            }

            // Stage 6: Update Fenwick Tree
            layout.setHeight(index, height);

            forceUpdate(version => version + 1);
        },
        [layout]
    );

    // Fast prefix sums
    const topSpacerHeight =
        layout.getOffset(startIndex);

    const bottomSpacerHeight =
        layout.getTotalHeight() -
        layout.getOffset(endIndex);

    return (
        <ScrollView
            onScroll={handleScroll}
            onLayout={handleLayout}
            scrollEventThrottle={16}
        >
            {/* Rows before visible window */}
            <View
                style={{
                    height: topSpacerHeight,
                }}
            />

            {/* Visible rows and adaptive buffer */}
            {data.slice(startIndex, endIndex).map(
                (item, localIndex) => {
                    const index =
                        startIndex + localIndex;

                    return (
                        <View
                            key={keyExtractor(item, index)}
                            onLayout={(event) => {
                                const height =
                                    event.nativeEvent.layout.height;

                                handleItemLayout(
                                    index,
                                    height
                                );
                            }}
                        >
                            {renderItem(item, index)}
                        </View>
                    );
                }
            )}

            {/* Rows after visible window */}
            <View
                style={{
                    height: bottomSpacerHeight,
                }}
            />
        </ScrollView>
    );
}
