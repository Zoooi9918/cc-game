'use client';

import { useState, useCallback, useMemo } from 'react';

interface HistoryNode<T> {
    state: T;
    moveDescription: string;
    parentIndex: number | null;
    childrenIndices: number[];
}

interface HistoryTreeState<T> {
    nodes: HistoryNode<T>[];
    currentIndex: number;
    mockEntryIndex: number | null;
    redoMap: Record<number, number>;
}

export function useGameHistory<T>(initialState: T) {
    const [tree, setTree] = useState<HistoryTreeState<T>>(() => ({
        nodes: [{
            state: initialState,
            moveDescription: 'Game Start',
            parentIndex: null,
            childrenIndices: [],
        }],
        currentIndex: 0,
        mockEntryIndex: null,
        redoMap: {},
    }));

    const currentState = tree.nodes[tree.currentIndex].state;
    const canUndo = tree.nodes[tree.currentIndex].parentIndex !== null;
    const canRedo = tree.nodes[tree.currentIndex].childrenIndices.length > 0;
    const isInMockMode = tree.mockEntryIndex !== null;

    const push = useCallback((newState: T, moveDescription: string = '') => {
        setTree(prev => {
            const newIndex = prev.nodes.length;
            const nodes = prev.nodes.map((node, i) =>
                i === prev.currentIndex
                    ? { ...node, childrenIndices: [...node.childrenIndices, newIndex] }
                    : node
            );
            nodes.push({
                state: newState,
                moveDescription,
                parentIndex: prev.currentIndex,
                childrenIndices: [],
            });
            return {
                ...prev,
                nodes,
                currentIndex: newIndex,
                redoMap: { ...prev.redoMap, [prev.currentIndex]: newIndex },
            };
        });
    }, []);

    const undo = useCallback(() => {
        setTree(prev => {
            const parentIndex = prev.nodes[prev.currentIndex].parentIndex;
            if (parentIndex === null) return prev;
            return {
                ...prev,
                currentIndex: parentIndex,
                redoMap: { ...prev.redoMap, [parentIndex]: prev.currentIndex },
            };
        });
    }, []);

    const redo = useCallback(() => {
        setTree(prev => {
            const children = prev.nodes[prev.currentIndex].childrenIndices;
            if (children.length === 0) return prev;
            const target = prev.redoMap[prev.currentIndex];
            const next = target !== undefined && children.includes(target)
                ? target
                : children[children.length - 1];
            return { ...prev, currentIndex: next };
        });
    }, []);

    const goTo = useCallback((index: number) => {
        setTree(prev => {
            if (index < 0 || index >= prev.nodes.length) return prev;
            return { ...prev, currentIndex: index };
        });
    }, []);

    const enterMockMode = useCallback(() => {
        setTree(prev => {
            if (prev.mockEntryIndex !== null) return prev;
            return { ...prev, mockEntryIndex: prev.currentIndex };
        });
    }, []);

    const exitMockMode = useCallback(() => {
        setTree(prev => {
            if (prev.mockEntryIndex === null) return prev;
            return { ...prev, currentIndex: prev.mockEntryIndex, mockEntryIndex: null };
        });
    }, []);

    const reset = useCallback((newInitialState: T) => {
        setTree({
            nodes: [{
                state: newInitialState,
                moveDescription: 'Game Start',
                parentIndex: null,
                childrenIndices: [],
            }],
            currentIndex: 0,
            mockEntryIndex: null,
            redoMap: {},
        });
    }, []);

    const movePath = useMemo(() => {
        const path: { index: number; description: string }[] = [];
        let idx: number | null = tree.currentIndex;
        while (idx !== null) {
            path.unshift({ index: idx, description: tree.nodes[idx].moveDescription });
            idx = tree.nodes[idx].parentIndex;
        }
        return path;
    }, [tree.currentIndex, tree.nodes]);

    return {
        currentState,
        push,
        undo,
        redo,
        goTo,
        enterMockMode,
        exitMockMode,
        reset,
        canUndo,
        canRedo,
        isInMockMode,
        movePath,
        currentIndex: tree.currentIndex,
        mockEntryIndex: tree.mockEntryIndex,
    };
}
