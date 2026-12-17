import { useCallback, useState } from 'react';
import type { TopologyState } from '../types/network';

interface HistoryState {
  past: TopologyState[];
  present: TopologyState;
  future: TopologyState[];
}

export function useWorkspaceHistory(initialTopology: TopologyState) {
  const [history, setHistory] = useState<HistoryState>({
    past: [],
    present: initialTopology,
    future: [],
  });

  const resetHistory = useCallback((nextTopology: TopologyState) => {
    setHistory({
      past: [],
      present: nextTopology,
      future: [],
    });
  }, []);

  const commitTopology = useCallback(
    (updater: TopologyState | ((prev: TopologyState) => TopologyState)) => {
      setHistory((prev) => {
        const nextPresent =
          typeof updater === 'function' ? updater(prev.present) : updater;
        if (nextPresent === prev.present) return prev;
        return {
          past: [...prev.past.slice(-39), prev.present],
          present: nextPresent,
          future: [],
        };
      });
    },
    []
  );

  /** Updates present state without pushing an undo frame (e.g. during active drag or ARP cache learn) */
  const replacePresentSilent = useCallback(
    (updater: TopologyState | ((prev: TopologyState) => TopologyState)) => {
      setHistory((prev) => ({
        ...prev,
        present: typeof updater === 'function' ? updater(prev.present) : updater,
      }));
    },
    []
  );

  const undo = useCallback(() => {
    setHistory((prev) => {
      if (prev.past.length === 0) return prev;
      const previous = prev.past[prev.past.length - 1];
      const newPast = prev.past.slice(0, -1);
      return {
        past: newPast,
        present: previous,
        future: [prev.present, ...prev.future],
      };
    });
  }, []);

  const redo = useCallback(() => {
    setHistory((prev) => {
      if (prev.future.length === 0) return prev;
      const next = prev.future[0];
      const newFuture = prev.future.slice(1);
      return {
        past: [...prev.past, prev.present],
        present: next,
        future: newFuture,
      };
    });
  }, []);

  return {
    topology: history.present,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    commitTopology,
    replacePresentSilent,
    undo,
    redo,
    resetHistory,
  };
}
