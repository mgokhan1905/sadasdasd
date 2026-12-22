var MeshoptRef = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // node_modules/meshoptimizer/meshopt_decoder_reference.js
  var meshopt_decoder_reference_exports = {};
  __export(meshopt_decoder_reference_exports, {
    MeshoptDecoder: () => MeshoptDecoder
  });
  var MeshoptDecoder = {};
  MeshoptDecoder.supported = true;
  MeshoptDecoder.ready = Promise.resolve();
  function assert(cond) {
    if (!cond) {
      throw new Error("Assertion failed");
    }
  }
  function dezig(v) {
    return v >>> 1 ^ -(v & 1);
  }
  MeshoptDecoder.decodeVertexBuffer = (target, elementCount, byteStride, source, filter) => {
    assert(source[0] === 160 || source[0] === 161);
    const version = source[0] & 15;
    const maxBlockElements = Math.min(8192 / byteStride & ~15, 256);
    const deltas = new Uint8Array(maxBlockElements * byteStride);
    const tailSize = version === 0 ? byteStride : byteStride + byteStride / 4;
    const tailDataOffs = source.length - tailSize;
    const tempData = source.slice(tailDataOffs, tailDataOffs + byteStride);
    const channels = version === 0 ? null : source.slice(tailDataOffs + byteStride, tailDataOffs + tailSize);
    let srcOffs = 1;
    const headerModes = [
      [0, 2, 4, 8],
      // v0
      [0, 1, 2, 4],
      // v1, when control is 0
      [1, 2, 4, 8]
      // v1, when control is 1
    ];
    for (let dstElemBase = 0; dstElemBase < elementCount; dstElemBase += maxBlockElements) {
      const attrBlockElementCount = Math.min(elementCount - dstElemBase, maxBlockElements);
      const groupCount = (attrBlockElementCount + 15 & ~15) >>> 4;
      const headerByteCount = (groupCount + 3 & ~3) >>> 2;
      const controlBitsOffs = srcOffs;
      srcOffs += version === 0 ? 0 : byteStride / 4;
      deltas.fill(0);
      for (let byte = 0; byte < byteStride; byte++) {
        const deltaBase = byte * attrBlockElementCount;
        const controlMode = version === 0 ? 0 : source[controlBitsOffs + (byte >>> 2)] >>> ((byte & 3) << 1) & 3;
        if (controlMode === 2) {
          continue;
        } else if (controlMode === 3) {
          deltas.set(source.subarray(srcOffs, srcOffs + attrBlockElementCount), deltaBase);
          srcOffs += attrBlockElementCount;
          continue;
        }
        const headerBitsOffs = srcOffs;
        srcOffs += headerByteCount;
        for (let group = 0; group < groupCount; group++) {
          const mode = source[headerBitsOffs + (group >>> 2)] >>> ((group & 3) << 1) & 3;
          const modeBits = headerModes[version === 0 ? 0 : controlMode + 1][mode];
          const deltaOffs = deltaBase + (group << 4);
          if (modeBits === 0) {
          } else if (modeBits === 1) {
            const srcBase = srcOffs;
            srcOffs += 2;
            for (let m = 0; m < 16; m++) {
              const shift = m & 7;
              let delta = source[srcBase + (m >>> 3)] >>> shift & 1;
              if (delta === 1) delta = source[srcOffs++];
              deltas[deltaOffs + m] = delta;
            }
          } else if (modeBits === 2) {
            const srcBase = srcOffs;
            srcOffs += 4;
            for (let m = 0; m < 16; m++) {
              const shift = 6 - ((m & 3) << 1);
              let delta = source[srcBase + (m >>> 2)] >>> shift & 3;
              if (delta === 3) delta = source[srcOffs++];
              deltas[deltaOffs + m] = delta;
            }
          } else if (modeBits === 4) {
            const srcBase = srcOffs;
            srcOffs += 8;
            for (let m = 0; m < 16; m++) {
              const shift = 4 - ((m & 1) << 2);
              let delta = source[srcBase + (m >>> 1)] >>> shift & 15;
              if (delta === 15) delta = source[srcOffs++];
              deltas[deltaOffs + m] = delta;
            }
          } else {
            deltas.set(source.subarray(srcOffs, srcOffs + 16), deltaOffs);
            srcOffs += 16;
          }
        }
      }
      for (let elem = 0; elem < attrBlockElementCount; elem++) {
        const dstElem = dstElemBase + elem;
        for (let byteGroup = 0; byteGroup < byteStride; byteGroup += 4) {
          let channelMode = version === 0 ? 0 : channels[byteGroup >>> 2] & 3;
          assert(channelMode !== 3);
          if (channelMode === 0) {
            for (let byte = byteGroup; byte < byteGroup + 4; byte++) {
              const delta = dezig(deltas[byte * attrBlockElementCount + elem]);
              const temp = tempData[byte] + delta & 255;
              const dstOffs = dstElem * byteStride + byte;
              target[dstOffs] = tempData[byte] = temp;
            }
          } else if (channelMode === 1) {
            for (let byte = byteGroup; byte < byteGroup + 4; byte += 2) {
              const delta = dezig(deltas[byte * attrBlockElementCount + elem] + (deltas[(byte + 1) * attrBlockElementCount + elem] << 8));
              let temp = tempData[byte] + (tempData[byte + 1] << 8);
              temp = temp + delta & 65535;
              const dstOffs = dstElem * byteStride + byte;
              target[dstOffs] = tempData[byte] = temp & 255;
              target[dstOffs + 1] = tempData[byte + 1] = temp >>> 8;
            }
          } else if (channelMode === 2) {
            const byte = byteGroup;
            const delta = deltas[byte * attrBlockElementCount + elem] + (deltas[(byte + 1) * attrBlockElementCount + elem] << 8) + (deltas[(byte + 2) * attrBlockElementCount + elem] << 16) + (deltas[(byte + 3) * attrBlockElementCount + elem] << 24);
            let temp = tempData[byte] + (tempData[byte + 1] << 8) + (tempData[byte + 2] << 16) + (tempData[byte + 3] << 24);
            const rot = channels[byteGroup >>> 2] >>> 4;
            temp = temp ^ (delta >>> rot | delta << 32 - rot);
            const dstOffs = dstElem * byteStride + byte;
            target[dstOffs] = tempData[byte] = temp & 255;
            target[dstOffs + 1] = tempData[byte + 1] = temp >>> 8 & 255;
            target[dstOffs + 2] = tempData[byte + 2] = temp >>> 16 & 255;
            target[dstOffs + 3] = tempData[byte + 3] = temp >>> 24;
          }
        }
      }
    }
    const tailSizePadded = Math.max(tailSize, version === 0 ? 32 : 24);
    assert(srcOffs == source.length - tailSizePadded);
    if (filter === "OCTAHEDRAL") {
      assert(byteStride === 4 || byteStride === 8);
      const dst = new (byteStride === 4 ? Int8Array : Int16Array)(target.buffer, target.byteOffset, elementCount * 4);
      const maxInt = byteStride === 4 ? 127 : 32767;
      for (let i = 0; i < elementCount * 4; i += 4) {
        let x = dst[i + 0], y = dst[i + 1], one = dst[i + 2];
        x /= one;
        y /= one;
        const z = 1 - Math.abs(x) - Math.abs(y);
        const t = Math.max(-z, 0);
        x -= x >= 0 ? t : -t;
        y -= y >= 0 ? t : -t;
        const h = maxInt / Math.sqrt(x * x + y * y + z * z);
        dst[i + 0] = Math.round(x * h);
        dst[i + 1] = Math.round(y * h);
        dst[i + 2] = Math.round(z * h);
      }
    } else if (filter === "QUATERNION") {
      assert(byteStride === 8);
      const dst = new Int16Array(target.buffer, target.byteOffset, elementCount * 4);
      for (let i = 0; i < elementCount * 4; i += 4) {
        const inputW = dst[i + 3];
        const maxComponent = inputW & 3;
        const s = Math.SQRT1_2 / (inputW | 3);
        let x = dst[i + 0] * s;
        let y = dst[i + 1] * s;
        let z = dst[i + 2] * s;
        let w = Math.sqrt(Math.max(0, 1 - x * x - y * y - z * z));
        dst[i + (maxComponent + 1) % 4] = Math.round(x * 32767);
        dst[i + (maxComponent + 2) % 4] = Math.round(y * 32767);
        dst[i + (maxComponent + 3) % 4] = Math.round(z * 32767);
        dst[i + (maxComponent + 0) % 4] = Math.round(w * 32767);
      }
    } else if (filter === "EXPONENTIAL") {
      assert((byteStride & 3) === 0);
      const expBits = new Uint32Array(1);
      const expFloat = new Float32Array(expBits.buffer);
      const src = new Int32Array(target.buffer, target.byteOffset, elementCount * (byteStride / 4));
      const dst = new Float32Array(target.buffer, target.byteOffset, elementCount * (byteStride / 4));
      for (let i = 0; i < elementCount * (byteStride / 4); i++) {
        const v = src[i];
        const exp = v >> 24, mantissa = v << 8 >> 8;
        expBits[0] = exp + 127 << 23;
        dst[i] = expFloat[0] * mantissa;
      }
    } else if (filter === "COLOR") {
      assert(byteStride === 4 || byteStride === 8);
      const maxInt = (1 << byteStride * 2) - 1;
      const data = new (byteStride === 4 ? Uint8Array : Uint16Array)(target.buffer, target.byteOffset, elementCount * 4);
      const dataSigned = new (byteStride === 4 ? Int8Array : Int16Array)(target.buffer, target.byteOffset, elementCount * 4);
      for (let i = 0; i < elementCount * 4; i += 4) {
        const y = data[i + 0];
        const co = dataSigned[i + 1];
        const cg = dataSigned[i + 2];
        const alphaInput = data[i + 3];
        const alphaBit = 31 - Math.clz32(alphaInput);
        const as = (1 << alphaBit + 1) - 1;
        const r = y + co - cg;
        const g = y + cg;
        const b = y - co - cg;
        let a = alphaInput & as >> 1;
        a = a << 1 | a & 1;
        const ss = maxInt / as;
        data[i + 0] = Math.round(r * ss);
        data[i + 1] = Math.round(g * ss);
        data[i + 2] = Math.round(b * ss);
        data[i + 3] = Math.round(a * ss);
      }
    }
  };
  function readfifo(fifo, n) {
    return fifo[fifo.offset - 1 - n & fifo.length - 1];
  }
  function pushfifo(fifo, n) {
    const offset = fifo.offset;
    fifo[offset] = n;
    fifo.offset = offset + 1 & fifo.length - 1;
  }
  MeshoptDecoder.decodeIndexBuffer = (target, count, byteStride, source) => {
    assert(source[0] === 225);
    assert(count % 3 === 0);
    assert(byteStride === 2 || byteStride === 4);
    let dst;
    if (byteStride === 2) dst = new Uint16Array(target.buffer);
    else dst = new Uint32Array(target.buffer);
    const triCount = count / 3;
    let codeOffs = 1;
    let dataOffs = codeOffs + triCount;
    let codeauxOffs = source.length - 16;
    function readLEB128() {
      let n = 0;
      for (let i = 0; ; i += 7) {
        const b = source[dataOffs++];
        n |= (b & 127) << i;
        if (b < 128) return n;
      }
    }
    let next = 0, last = 0;
    const edgefifo = new Uint32Array(32);
    const vertexfifo = new Uint32Array(16);
    edgefifo.offset = 0;
    vertexfifo.offset = 0;
    function decodeIndex(v) {
      return last += dezig(v);
    }
    let dstOffs = 0;
    for (let i = 0; i < triCount; i++) {
      const code = source[codeOffs++];
      const b0 = code >>> 4, b1 = code & 15;
      if (b0 < 15) {
        const a = readfifo(edgefifo, (b0 << 1) + 0), b = readfifo(edgefifo, (b0 << 1) + 1);
        let c = -1;
        if (b1 === 0) {
          c = next++;
          pushfifo(vertexfifo, c);
        } else if (b1 < 13) {
          c = readfifo(vertexfifo, b1);
        } else if (b1 === 13) {
          c = --last;
          pushfifo(vertexfifo, c);
        } else if (b1 === 14) {
          c = ++last;
          pushfifo(vertexfifo, c);
        } else if (b1 === 15) {
          const v = readLEB128();
          c = decodeIndex(v);
          pushfifo(vertexfifo, c);
        }
        pushfifo(edgefifo, b);
        pushfifo(edgefifo, c);
        pushfifo(edgefifo, c);
        pushfifo(edgefifo, a);
        dst[dstOffs++] = a;
        dst[dstOffs++] = b;
        dst[dstOffs++] = c;
      } else {
        let a = -1, b = -1, c = -1;
        if (b1 < 14) {
          const e = source[codeauxOffs + b1];
          const z = e >>> 4, w = e & 15;
          a = next++;
          if (z === 0) b = next++;
          else b = readfifo(vertexfifo, z - 1);
          if (w === 0) c = next++;
          else c = readfifo(vertexfifo, w - 1);
          pushfifo(vertexfifo, a);
          if (z === 0) pushfifo(vertexfifo, b);
          if (w === 0) pushfifo(vertexfifo, c);
        } else {
          const e = source[dataOffs++];
          if (e === 0) next = 0;
          const z = e >>> 4, w = e & 15;
          if (b1 === 14) a = next++;
          else a = decodeIndex(readLEB128());
          if (z === 0) b = next++;
          else if (z === 15) b = decodeIndex(readLEB128());
          else b = readfifo(vertexfifo, z - 1);
          if (w === 0) c = next++;
          else if (w === 15) c = decodeIndex(readLEB128());
          else c = readfifo(vertexfifo, w - 1);
          pushfifo(vertexfifo, a);
          if (z === 0 || z === 15) pushfifo(vertexfifo, b);
          if (w === 0 || w === 15) pushfifo(vertexfifo, c);
        }
        pushfifo(edgefifo, a);
        pushfifo(edgefifo, b);
        pushfifo(edgefifo, b);
        pushfifo(edgefifo, c);
        pushfifo(edgefifo, c);
        pushfifo(edgefifo, a);
        dst[dstOffs++] = a;
        dst[dstOffs++] = b;
        dst[dstOffs++] = c;
      }
    }
  };
  MeshoptDecoder.decodeIndexSequence = (target, count, byteStride, source) => {
    assert(source[0] === 209);
    assert(byteStride === 2 || byteStride === 4);
    let dst;
    if (byteStride === 2) dst = new Uint16Array(target.buffer);
    else dst = new Uint32Array(target.buffer);
    let dataOffs = 1;
    function readLEB128() {
      let n = 0;
      for (let i = 0; ; i += 7) {
        const b = source[dataOffs++];
        n |= (b & 127) << i;
        if (b < 128) return n;
      }
    }
    const last = new Uint32Array(2);
    for (let i = 0; i < count; i++) {
      const v = readLEB128();
      const b = v & 1;
      const delta = dezig(v >>> 1);
      dst[i] = last[b] += delta;
    }
  };
  MeshoptDecoder.decodeGltfBuffer = (target, count, size, source, mode, filter) => {
    const table = {
      ATTRIBUTES: MeshoptDecoder.decodeVertexBuffer,
      TRIANGLES: MeshoptDecoder.decodeIndexBuffer,
      INDICES: MeshoptDecoder.decodeIndexSequence
    };
    assert(table[mode] !== void 0);
    table[mode](target, count, size, source, filter);
  };
  MeshoptDecoder.decodeGltfBufferAsync = (count, size, source, mode, filter) => {
    const target = new Uint8Array(count * size);
    MeshoptDecoder.decodeGltfBuffer(target, count, size, source, mode, filter);
    return Promise.resolve(target);
  };
  return __toCommonJS(meshopt_decoder_reference_exports);
})();
