---
name: ExamsValley Design System
colors:
  surface: '#faf8ff'
  surface-dim: '#d9d9e5'
  surface-bright: '#faf8ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f3f3fe'
  surface-container: '#ededf9'
  surface-container-high: '#e7e7f3'
  surface-container-highest: '#e1e2ed'
  on-surface: '#191b23'
  on-surface-variant: '#434655'
  inverse-surface: '#2e3039'
  inverse-on-surface: '#f0f0fb'
  outline: '#737686'
  outline-variant: '#c3c6d7'
  surface-tint: '#0053db'
  primary: '#004ac6'
  on-primary: '#ffffff'
  primary-container: '#2563eb'
  on-primary-container: '#eeefff'
  inverse-primary: '#b4c5ff'
  secondary: '#006c4a'
  on-secondary: '#ffffff'
  secondary-container: '#82f5c1'
  on-secondary-container: '#00714e'
  tertiary: '#6a1edb'
  on-tertiary: '#ffffff'
  tertiary-container: '#8343f4'
  on-tertiary-container: '#f7edff'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#dbe1ff'
  primary-fixed-dim: '#b4c5ff'
  on-primary-fixed: '#00174b'
  on-primary-fixed-variant: '#003ea8'
  secondary-fixed: '#85f8c4'
  secondary-fixed-dim: '#68dba9'
  on-secondary-fixed: '#002114'
  on-secondary-fixed-variant: '#005137'
  tertiary-fixed: '#eaddff'
  tertiary-fixed-dim: '#d2bbff'
  on-tertiary-fixed: '#25005a'
  on-tertiary-fixed-variant: '#5a00c6'
  background: '#faf8ff'
  on-background: '#191b23'
  surface-variant: '#e1e2ed'
  surface-background: '#F8FAFC'
  surface-card: '#FFFFFF'
  text-primary: '#0F172A'
  text-secondary: '#475569'
  accent-error: '#DC2626'
  accent-warning: '#D97706'
  accent-success: '#10B981'
  border-subtle: '#E2E8F0'
typography:
  display-lg:
    fontFamily: Lexend
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Lexend
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  title-sm:
    fontFamily: Lexend
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 24px
  body-lg:
    fontFamily: Source Sans 3
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Source Sans 3
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  label-caps:
    fontFamily: Source Sans 3
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.05em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  base: 4px
  margin-edge: 16px
  gutter: 12px
  stack-sm: 8px
  stack-md: 16px
  stack-lg: 24px
  touch-target-min: 44px
---

# ExamsValley Mobile App - Design Document

## 📱 Overview

This document outlines the design specifications for the **ExamsValley Mobile Application**, a cross-platform educational management platform optimized for iOS and Android devices. The app provides a seamless learning experience for students, teaching capabilities for educators, and administrative tools for platform managers.

**Target Platforms:** iOS 14+, Android 9+  
**Development Framework:** React Native / Expo or Flutter  
**Base URL:** https://api.examsvalley.com  

---

## 🎯 Design Principles

1. **Mobile-First Approach** - Optimized for touch interactions and small screens
2. **Minimal Data Usage** - Efficient caching and offline-first capabilities
3. **Fast Performance** - Sub-2s load times for critical features
4. **Accessibility** - WCAG 2.1 AA compliance, high contrast modes
5. **Intuitive Navigation** - Bottom tab bar for primary features
6. **Consistency** - Unified design language across all user roles

---

## 🎨 Design System

### Color Palette
