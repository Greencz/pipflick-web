# Registering the page for Google Cast

A TV with Google Cast only opens pages that Google knows. This is how the page in this folder gets its id. Until then PipFlick uses
the id of Jellyfin's page, so sending films works, only with Jellyfin's look on the TV.

**It costs 5 US dollars, once.** Google does not give them back. There is no yearly fee.

From [Google's own guide](https://developers.google.com/cast/docs/registration), read in December 2026.

## 1. Put the page on the web

    npm ci
    node tv/build.mjs cast

Copy everything from `tv/out/cast` to an address that starts with `https`, for example `https://pipflick.com/cast/`. Open it in a
browser: a robin in popcorn has to appear. The certificate has to be a normal one. A Cast device does not take one you made yourself.

## 2. Get the account and the id

1. Open <https://cast.google.com/publish> and sign in with the Google account that should own it.
2. Agree to the terms and pay the 5 dollars.
3. Choose **Add New Application**, then **Custom Receiver**.
4. Type:
   - Name: `PipFlick`
   - Receiver Application URL: the address from step 1, with the `/` at the end
   - "Supports casting to audio-only devices": leave it off
   - "Supports relay casting": leave it off
5. Save. The new row has an **Application ID**, eight letters and digits. It is not a secret.

## 3. Try it on your own TV

Until it is published, the page opens only on devices you name here.

1. Find the serial number **of Google Cast**:
   - Chromecast without a remote: open the Console in Chrome on the same network and cast that tab to it. The number is shown and read aloud.
   - Google TV and Android TV: it is not the number on the box. Switch on the developer mode, then look in Settings > System > Cast, or
     Settings > Device Preferences > Google Cast. It changes when the TV is reset.
2. In the Console choose **Add New Device**, type the number and any description.
3. Wait about 15 minutes until it says **Ready for Testing**. Then pull the plug of the device and put it back.
4. Give your PipFlick the id: stop it, and in `config/system.xml` put this first in `CastReceiverApplications`:

       <CastReceiverApplication>
         <Id>your id</Id>
         <Name>PipFlick</Name>
       </CastReceiverApplication>

   Start it again. In PipFlick, choose "PipFlick" as the Google Cast version in the playback settings of your account, save and reload the page.
5. Send a film. Try at least: pause, moving in the film, subtitles, the next episode, and a PipFlick with `http` and one with `https`.

What the page writes about its work can be read in Chrome on the same network at `chrome://inspect`.

## 4. Publish it

1. In the Console open the application and fill in:
   - Sender Details, Android: package name `io.github.greencz.pipflick`
   - Sender Details, Web: the address of the website, for example `https://pipflick.com`
   - Listing Details: a title of up to 50 letters, a description of up to 80, a category, and a picture of 512 × 512
   - Whether Google may list it among apps for Cast. It works the same without that.
2. Choose **Publish**. From then on it opens on every device in the world.

A new version of the page only has to be copied to the same address. Changes in the Console count after publishing again.

## 5. Everybody gets it

Put the id first in the list that new and existing servers get (`CastReceiverApplications` in the server). The web client and the app
for Android ask the server for it and need no change.
