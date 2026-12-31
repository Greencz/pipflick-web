# PipFlick on TVs

Everything a TV shows comes from the web client. It recognises a TV by itself and has a menu and controls for the remote control.
What lies here turns it into apps for the stores of the makers. Android TV, Google TV and Fire TV have their own app in
[pipflick-android](https://github.com/Greencz/pipflick-android).

| | What is in the app | How it is packed |
| --- | --- | --- |
| LG, webOS 5 (2020) and newer | the first screen, and a small program that finds a PipFlick at home | `ares-package` |
| Samsung, Tizen 6 (2021) and newer | the whole web client, because Samsung wants it inside | `tizen package` |
| Xbox One, Series S and X | the first screen, and a small app in C# around it (`tv/xbox`) | Visual Studio, or GitHub |
| Fire TV with Vega OS (2025) and newer | the first screen, and a small app in React Native around it (`tv/vega`) | Amazon's Vega SDK |
| Google Cast | a page that the TV opens when a phone or computer sends a film | any `https` address |

The first screen (`src/tvShell/start`) asks once which PipFlick to open, and from then on the same one opens by itself. The page of
the server then runs inside of it, so it is always of the same version as the server. `src/tvShell/page.ts` says how the two talk.
On an Xbox it takes the place of the first screen instead, because a secure page may not show one without https inside, and most servers
at home have none. On Vega it does too, because the keyboard there cannot delete in a page inside another page. The app for Samsung
can be of another version than the server, and `src/tvShell/fit.ts` tells people when that matters.

## Packing

    npm ci
    npm run build:production              # only Samsung needs it
    node tv/build.mjs lg samsung cast     # makes tv/out/lg, tv/out/samsung and tv/out/cast

LG, with `npm i -g @webos-tools/cli`:

    ares-package tv/out/lg/app tv/out/lg/service -o tv/out

Samsung, with the [Tizen Studio](https://docs.tizen.org/application/tizen-studio/) command line and a certificate of your own. A TV
only takes a certificate that Samsung made for you and that names the TV:

    tizen package -t wgt -s <your profile> -- tv/out/samsung

Xbox, on Windows with Visual Studio 2022 and its part for UWP. The workflow "PipFlick for Xbox" in
[pipflick](https://github.com/Greencz/pipflick/actions) does the same on GitHub:

    node tv/build.mjs xbox
    msbuild tv\xbox\PipFlick.csproj /restore /p:Configuration=Release /p:Platform=x64 /p:UapAppxPackageBuildMode=SideloadOnly
        /p:AppxPackageSigningEnabled=true /p:PackageCertificateThumbprint=<a certificate of yours for CN=PipFlick>

Fire TV with Vega, with Amazon's [Vega SDK](https://developer.amazon.com/docs/vega/latest/install-vega-sdk.html) for macOS or Linux.
It needs no account:

    node tv/build.mjs vega
    cd tv/vega && npm ci && npm run build     # makes build/<processor>-release/*.vpkg

## Trying it on your own TV

- LG: the app "Developer Mode" from LG's store and a free account for developers, then `ares-setup-device` and `ares-install`.
- Samsung: type 12345 in the Apps panel to switch on the developer mode, then `sdb connect <address of the TV>` and `tizen install`.
- Xbox: the app "Xbox Dev Mode" from the Store on the console and an account in Microsoft's Partner Center switch on the developer
  mode. The console then shows an address for the browser of a computer. There, under "Add", choose the `.msix` of PipFlick, then the
  packages for x64 from the folder `Dependencies`, and start it from the list. Set its type to "App", not "Game". The package comes from
  that workflow (`pipflick-xbox` at the bottom of a run) or from your own build.

## More about the Xbox

- `tv/xbox/page.js` is what the app and the pages say to each other. Before a film the TV switches to its frame rate and to HDR, and
  back afterwards.
- 4K films in HEVC: Microsoft gives the right to play them (`hevcPlayback` in `Package.appxmanifest`) only to those it has approved, so
  it is not in there. Where the console refuses such a film, the server converts it. Whoever builds the app only for themselves can add
  `<rescap:Capability Name="hevcPlayback" />`, as jellyfin-xbox does.
- The app does not look for a PipFlick at home yet, the address is typed. It would belong into `MainPage.xaml.cs` as one more message
  next to `load`: ask over UDP on port 7359 as `tv/lg/service/finder.js` does, and hand every answer to `findNearby` in
  `src/tvShell/start/platform.ts`, where `canFind` hides that part of the first screen today.
- The frame rate, HDR and the part for the web client follow [jellyfin-xbox](https://github.com/jellyfin/jellyfin-xbox) (GPL-2.0).

## More about Vega

- The SDK has a virtual TV. `vega device install-app -p <the .vpkg>` and `vega device launch-app -a io.github.greencz.pipflick.main`
  put the app there and start it. A PipFlick on the same computer has the address `10.0.2.2:8096` in it. Nobody has tried the app on
  a real Fire TV yet.
- `npm test`, `npm run types` and `npm run lint` in `tv/vega` check the app. The tools of the web client leave this folder out.
- The view also reports pictures and questions inside a page that failed. `App.tsx` listens only when the page of the server itself
  fails.
- The app does not look for a PipFlick at home yet, the address is typed. It would belong into `App.tsx`: a native module asks over UDP
  on port 7359 as `tv/lg/service/finder.js` does, and hands every answer to `findNearby` in `src/tvShell/start/platform.ts`, where
  `canFind` hides that part of the first screen today.
- The project started from the template for web apps in the SDK. Amazon's packages (`@amazon-devices/...`) come from npm under their own
  licence and are not in this repository.

## Google Cast

`tv/cast` is the page on the TV when somebody sends a film to it. `src/plugins/chromecastPlayer` is the other end, in the web client and
in the app for Android. Both speak the language of [jellyfin-chromecast](https://github.com/jellyfin/jellyfin-chromecast), so this page
also works with Jellyfin, and its page with PipFlick. What a device can play (`deviceProfile.ts`, `codecSupport.ts` and their tests)
is taken from there, GPL-2.0-or-later like this repository. The rest is written for PipFlick.

Google opens only pages it knows. [How to register it](cast/REGISTER.md).

**The page needs `https`, the PipFlick behind it does not.** Google wants `https` for the page once it is published, and
[allows `http`](https://developers.google.com/cast/docs/registration) for what it loads. Cast devices have an exception for that in
their browser, and they may ask addresses at home. What does not work:

- `https` with a certificate you made yourself: the device refuses it, and nobody can tell it otherwise.
- An address that only the phone or computer knows, for example over a VPN. The TV opens the same address by itself.
- Sending from Chrome on a computer when PipFlick is opened over `http`: Chrome offers Cast only to pages with `https` or on the same
  computer. The app for Android has no such limit.

The key of the account comes with every message. The page keeps it only in memory and writes it nowhere.
