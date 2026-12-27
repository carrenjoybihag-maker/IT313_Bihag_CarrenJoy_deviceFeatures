# IT313 – Campus Connect Device Features

This is a learning/reference implementation for Laboratory 14. Review it, customize the UI and explanations, and make sure you can explain every part before recording your own demonstration. Your instructor's sheet requires your own original work.

## Features included
- Profile photo from the gallery or camera.
- Photo URI saved with AsyncStorage so it remains after an app restart.
- Camera permission explanation before asking; blocked permission offers Open Settings.
- Location permission requested only after tapping **Check In**.
- Haversine distance calculation and a 200-meter check-in limit.
- Location status for locating, successful check-in, too far, denied, and unavailable cases.
- Local notification reminder using a time-interval trigger, Android notification channel, and cancel action.
- Notification response listener opens the matching Event Details screen and is removed when the app unmounts.

## Permissions
| Permission | Why it is needed | If refused |
|---|---|---|
| Photo library | Choose a profile photo | The app remains usable with initials or the previous photo. |
| Camera | Take a profile photo | The app remains usable; blocked permission offers Settings. |
| Foreground location | Verify proximity to an event during Check In | Check-in is not completed; events and profile remain usable. |
| Notifications | Show the event reminder | The reminder is not scheduled; other app features remain usable. |

## Run
1. Install Node.js (the version supported by your Expo SDK) and VS Code.
2. Extract this project folder.
3. Open the extracted folder in VS Code.
4. In the terminal, run:

   ```bash
   npm install
   npx expo start
   ```

5. Scan the QR code with Expo Go, or press `a` to open an Android emulator.

## Testing location
The sample event coordinates are the ICT Auditorium and Gymnasium coordinates provided in the lab sheet. For a meaningful test, use an emulator location near one of those venues, then change the emulator location to a point more than 200 meters away. Do not use your real home location in your recording. Physical device GPS accuracy and emulator location settings can affect results.

## Test checklist
- [ ] Choose a photo from the gallery.
- [ ] Take a photo with the camera.
- [ ] Restart the app and verify the photo remains.
- [ ] Check in within 200 meters of an event.
- [ ] Check in more than 200 meters away.
- [ ] Deny location permission and verify the app remains usable.
- [ ] Deny camera permission; test Open Settings if permission becomes blocked.
- [ ] Schedule a short reminder and verify the notification appears.
- [ ] Cancel a scheduled reminder.
- [ ] Tap a notification and verify the matching event details opens.

## Important notes
- Test notifications on a physical device or supported emulator; behavior can vary by platform and Expo Go version.
- The app uses the sample event coordinates from the lab. Change them only if you have a suitable test venue.
- The lab requires a recorded, edited video of at most 20 minutes and a public GitHub repository named `IT313_LastName_FirstName_DeviceFeatures`. The requested folder name here is `IT313_Ontario_francismie_DeviceFeature`; adjust the GitHub repository name if your instructor requires the exact format from the sheet.
- The lab sheet says the code and explanations must be your own original work, not copied or AI-generated. Treat this project as a study scaffold: inspect, test, and rewrite/adapt it in your own understanding before submission.
