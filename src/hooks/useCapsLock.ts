import { useSyncExternalStore } from 'react';

export interface CapsLockStateSnapshot {
  isCapsLockOn: boolean;
  capsLockState: boolean | null;
  isTextFieldFocused: boolean;
}

const EDITABLE_INPUT_TYPES = new Set([
  'text',
  'email',
  'password',
  'search',
  'url',
  'tel'
]);

function isEditableTextElement(el: Element | null): boolean {
  if (!el || !(el instanceof HTMLElement)) return false;

  if (el instanceof HTMLTextAreaElement) {
    return !el.readOnly && !el.disabled;
  }

  if (el instanceof HTMLInputElement) {
    if (el.readOnly || el.disabled) return false;
    const rawType = el.getAttribute('type');
    const normalizedType = (rawType ? rawType.trim().toLowerCase() : 'text') || 'text';
    return EDITABLE_INPUT_TYPES.has(normalizedType);
  }

  return el.isContentEditable;
}

let currentSnapshot: CapsLockStateSnapshot = {
  isCapsLockOn: false,
  capsLockState: null,
  isTextFieldFocused: false
};

const listeners = new Set<() => void>();
let isSubscribedToDom = false;

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

function updateSnapshot(partial: Partial<CapsLockStateSnapshot>) {
  const nextCaps =
    partial.capsLockState !== undefined ? partial.capsLockState : currentSnapshot.capsLockState;
  const nextFocused =
    partial.isTextFieldFocused !== undefined
      ? partial.isTextFieldFocused
      : currentSnapshot.isTextFieldFocused;
  const nextIsOn = nextCaps === true;

  if (
    currentSnapshot.capsLockState === nextCaps &&
    currentSnapshot.isTextFieldFocused === nextFocused &&
    currentSnapshot.isCapsLockOn === nextIsOn
  ) {
    return;
  }

  currentSnapshot = {
    isCapsLockOn: nextIsOn,
    capsLockState: nextCaps,
    isTextFieldFocused: nextFocused
  };
  emitChange();
}

function readModifierFromEvent(event: KeyboardEvent | MouseEvent) {
  if (typeof event.getModifierState !== 'function') return;
  const state = event.getModifierState('CapsLock');
  if (typeof state === 'boolean') {
    updateSnapshot({ capsLockState: state });
  }
}

function handleKeyEvent(event: KeyboardEvent) {
  readModifierFromEvent(event);
}

function handleMouseDown(event: MouseEvent) {
  readModifierFromEvent(event);
}

function handleFocusIn(event: FocusEvent) {
  const target = event.target instanceof Element ? event.target : document.activeElement;
  updateSnapshot({ isTextFieldFocused: isEditableTextElement(target) });
}

function handleFocusOut(event: FocusEvent) {
  const nextTarget = event.relatedTarget instanceof Element ? event.relatedTarget : null;
  updateSnapshot({ isTextFieldFocused: isEditableTextElement(nextTarget) });
}

function handleWindowBlur() {
  updateSnapshot({ isTextFieldFocused: false });
}

function handleWindowFocus() {
  updateSnapshot({ isTextFieldFocused: isEditableTextElement(document.activeElement) });
}

function attachDomListeners() {
  if (isSubscribedToDom || typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }
  isSubscribedToDom = true;

  // Sincroniza el foco inicial si ya había un input enfocado al suscribirse
  updateSnapshot({ isTextFieldFocused: isEditableTextElement(document.activeElement) });

  window.addEventListener('keydown', handleKeyEvent, true);
  window.addEventListener('keyup', handleKeyEvent, true);
  window.addEventListener('mousedown', handleMouseDown, true);
  window.addEventListener('blur', handleWindowBlur);
  window.addEventListener('focus', handleWindowFocus);
  document.addEventListener('focusin', handleFocusIn, true);
  document.addEventListener('focusout', handleFocusOut, true);
}

function detachDomListeners() {
  if (!isSubscribedToDom || typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }
  isSubscribedToDom = false;

  window.removeEventListener('keydown', handleKeyEvent, true);
  window.removeEventListener('keyup', handleKeyEvent, true);
  window.removeEventListener('mousedown', handleMouseDown, true);
  window.removeEventListener('blur', handleWindowBlur);
  window.removeEventListener('focus', handleWindowFocus);
  document.removeEventListener('focusin', handleFocusIn, true);
  document.removeEventListener('focusout', handleFocusOut, true);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) {
    attachDomListeners();
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      detachDomListeners();
    }
  };
}

function getSnapshot(): CapsLockStateSnapshot {
  return currentSnapshot;
}

const SERVER_SNAPSHOT: CapsLockStateSnapshot = {
  isCapsLockOn: false,
  capsLockState: null,
  isTextFieldFocused: false
};

function getServerSnapshot(): CapsLockStateSnapshot {
  return SERVER_SNAPSHOT;
}

export function useCapsLock(): CapsLockStateSnapshot {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
