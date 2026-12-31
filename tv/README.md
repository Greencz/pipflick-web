# PipFlick on TVs

Everything a TV shows comes from the web client. It recognises a TV by itself and has a menu and controls for the remote control.
What lies here turns it into apps for the stores of the makers. Android TV, Google TV and Fire TV have their own app in
[pipflick-android](https://github.com/Greencz/pipflick-android).

| | What is in the app | How it is packed |
| --- | --- | --- |
| LG, webOS 5 (2020) and newer | the first screen, and a small program that finds a PipFlick at home | `ares-package` |
| Samsung, Tizen 6 (2021) and newer | the whole web client, because Samsung wants it inside | `tizen package` |
| Fire TV with Vega, Xbox | the first screen | in the apps around it |

The first screen (`src/tvShell/start`) asks once which PipFlick to open, and from then on the same one opens by itself. The page of
the server then runs inside of it, so it is always of the same version as the server. `src/tvShell/page.ts` says how the two talk.
The app for Samsung can be of another version than the server, and `src/tvShell/fit.ts` tells people when that matters.

## Packing

    npm ci
    npm run build:production              # only Samsung needs it
    node tv/build.mjs lg samsung          # makes tv/out/lg and tv/out/samsung

LG, with `npm i -g @webos-tools/cli`:

    ares-package tv/out/lg/app tv/out/lg/service -o tv/out

Samsung, with the [Tizen Studio](https://docs.tizen.org/application/tizen-studio/) command line and a certificate of your own. A TV
only takes a certificate that Samsung made for you and that names the TV:

    tizen package -t wgt -s <your profile> -- tv/out/samsung

## Trying it on your own TV

- LG: the app "Developer Mode" from LG's store and a free account for developers, then `ares-setup-device` and `ares-install`.
- Samsung: type 12345 in the Apps panel to switch on the developer mode, then `sdb connect <address of the TV>` and `tizen install`.
