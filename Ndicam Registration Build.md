# Ndicam Group Event Registration: Build Spec

## 1. Goal
A guest scans a QR code, fills in one short form and gets an access code for entry. Staff check the code at the gate. The organisers keep a contact list of guests who agreed to hear from them.

**Event:** ILE Festival presents Ndicam Group, guest artist Sango Edi
**Date:** Sunday 3 January 2027 (no start time on the flyer)
**Venue:** Residence Ndicam, Douala, behind Mbingo Hospital and Buca Voyages

### Working assumptions (change if wrong)
- Entry is free, so there is no payment step
- A few hundred guests at most
- Guests message +237 681 352 175 on WhatsApp
- Sign-up is for ages 18 and over

## 2. Stack
- Google Apps Script web app (form, staff page and server logic)
- Google Sheets (database)
- No hosting fee, no passwords, no OTP, no paid messaging service

Files: `Code.gs`, `Index.html` (guest), `Staff.html` (gate)

## 3. Design

### Direction
Minimal. One column, lots of space, one orange button per screen. The flyer's colours without its effects.

### Colour palette
| Token | Hex | Use |
|---|---|---|
| `--ember` | `#C8400F` | Buttons, links, focus |
| `--flame` | `#F4511E` | Accent bar, large shapes only |
| `--cocoa` | `#3A0F05` | Headings, body text, success screen background |
| `--clay` | `#7A5A50` | Helper text |
| `--cream` | `#FFF7F2` | Page background |
| `--white` | `#FFFFFF` | Input fields, text on dark or ember |
| `--line` | `#EEDDD4` | 1px input borders |
| `--ok` | `#1F7A4D` | Valid entry |
| `--error` | `#B3261E` | Errors, used or unknown code |

### Type
- Font: Poppins (Google Fonts)
- Title: 800 weight, 34px, line height 1.1, wraps only at the margin
- Body: 400 weight, 16px
- Button: 600 weight, 17px
- Access code: 800 weight, 44px
- No letter spacing anywhere

### Components
- Corner radius: 14px for inputs and buttons, 20px for cards
- Inputs and buttons: 52px tall, full width
- Borders: 1px only
- Icons: inline SVG, no emojis
- Logo: top left, 48px tall (text "ILE Festival" until the logo file is supplied)
- Page width: 420px maximum, 20px side padding

## 4. Screens

### A. Registration
1. Logo, then language switch (EN / FR) at top right
2. Title: **Get your pass**
3. Line: "Ndicam Group, Sunday 3 January, Douala"
4. Fields:
   - Full name (required)
   - Age (required, 18 to 99)
   - Gender (required, two buttons: Male / Female)
   - WhatsApp number (required, prefilled +237)
   - Email (optional)
5. Checkbox, required, unticked:
   - EN: "I agree that Ndicam Group stores my details to manage entry."
   - FR: "J'accepte que Ndicam Group conserve mes informations pour gérer l'entrée."
6. Checkbox, optional, unticked:
   - EN: "Send me news about future events and products."
   - FR: "Envoyez-moi des nouvelles des prochains événements et produits."
7. Small text: "Ask us on WhatsApp to see or delete your details."
8. Button: **Get my code**

### B. Your pass
- Cocoa background, white text
- Guest name and large code, for example `NDC-4F7K`
- "Screenshot this screen. You need it at the gate."
- Button: **Message us on WhatsApp**
  `https://wa.me/237681352175?text=Hi%2C%20I%20have%20registered%20for%20the%20event.`
- Line: "Save our number to receive updates."

### C. Staff check-in (`?page=staff`)
- PIN entry
- One search box: code or phone number
- Result card: name, age, gender, status
- Button: **Mark as entered**
- Green for valid, red for already used or not found
- Counter: registered and entered

## 5. Data (sheet tab `Guests`)
| Column | Example |
|---|---|
| created_at | 2027-01-02 10:14 |
| code | NDC-4F7K |
| name | Jane Doe |
| age | 27 |
| gender | Female |
| phone | +237600000000 |
| email | jane@example.com |
| marketing_consent | yes / no |
| language | en / fr |
| entered_at | empty until check-in |

## 6. Rules
- **Phone:** strip spaces and dashes. A 9-digit number starting with 6 gets +237. Other countries must start with +.
- **Code:** `NDC-` plus 4 random characters from `ABCDEFGHJKMNPQRSTUVWXYZ23456789`. Check it is unique.
- **Duplicates:** if the phone exists and the name matches, show the same code. If the name differs, show "This number is already registered. Please see our team."
- **Concurrency:** use `LockService` around registration and check-in.
- **Validation:** repeat every check on the server.
- **Sheet safety:** store phone as text. Prefix any input starting with `=`, `+`, `-` or `@` with an apostrophe.
- **Staff security:** keep a PIN of at least 6 digits in Script Properties and verify it on every staff request. Never send the guest list to the guest page.
- **Errors:** keep the form filled and show a retry message if the network fails. Disable the button while saving.
- **Marketing list:** include only rows where `marketing_consent` is yes.

## 7. Deploy
1. Create a Google Sheet, then open Extensions > Apps Script.
2. Add the three files.
3. In Script Properties, set `STAFF_PIN`.
4. Deploy > New deployment > Web app. Execute as **Me**, access **Anyone**.
5. Set the viewport in `doGet` with `addMetaTag`.
6. Turn the web app link into a QR code and test it before printing.

Note: Google may show a small "created by a Google Apps Script user" banner above the page.

## 8. Test before sharing
- [ ] Register on Android and iPhone using mobile data
- [ ] Submit the same number twice
- [ ] Try age 17 and an invalid phone number
- [ ] Check a code in, then try it again
- [ ] Open the staff page with a wrong PIN
- [ ] Have several people submit at the same time
- [ ] Switch to French and complete a sign-up

## 9. Gate backup
Print or download the guest list on Sunday morning in case the network fails.

## 10. Before launch
- Ask a lawyer whether authorisation from the data protection authority is needed (Law No. 2024/017)
- Limit who can open the Google Sheet
- Get the logo file and start time from the organiser
