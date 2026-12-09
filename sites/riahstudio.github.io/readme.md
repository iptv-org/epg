# riahstudio.github.io

https://riahstudio.github.io/riah-tv/guide.xml

### Download the guide

```sh
npm run grab --- --sites=riahstudio.github.io
```

### Update channel list

```sh
npm run channels:parse --- --config=./sites/riahstudio.github.io/riahstudio.github.io.config.js --output=./sites/riahstudio.github.io/riahstudio.github.io.channels.xml
```

### Test

```sh
npm test --- riahstudio.github.io
```
