# PairingCode

The code a new waiting-room screen shows until the owner pairs it «رمز الربط».

Coded from the sheet the owner approved on 2026-12-01 (Shifa Screens · Clinic web, page "Proposals", `A05SheetTv`, slice A-05-01, improvement 19), tested in Arabic RTL and English LTR.

## When to use
- The waiting-room screen before it is paired, and after its pairing was revoked.
- Not for sign-in codes (OtpInput takes a code; this one shows it).

## Look
Always dark. Six large digits in boxes, left to right in both directions, a QR that opens «إضافة شاشة» with the code filled, and the time left («صالح 9:41 دقيقة») with a hint after it. Expired: «انتهت صلاحية الرمز», the digits muted, no QR. Every size is a count of the TV unit (`tv-720` for 1280×720).

## Behaviour
Read only: the digits are one image named «رمز الربط 4 8 2 9 1 3», read digit by digit; the QR is an image named by what it opens. Arabic-Indic digits are accepted, Western shown.

## What you provide (design system)
`code`, `url` (the add page with the code), `secondsLeft`, `hint`.

## Tokens
`shifa-color-bg-app`, `shifa-color-bg-surface`, `shifa-color-border-strong`, `shifa-color-text-muted`, `shifa-color-scan-bg`, `shifa-color-scan-fg`, `shifa-space-1` (the TV unit).
