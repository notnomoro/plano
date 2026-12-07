function muxMp4(videoBytes, audioBytes) {
    const video = readTrack(videoBytes);
    const audio = readTrack(audioBytes);
    if (video.handler !== "vide" || audio.handler !== "soun") {
        throw new Error("pistas");
    }
    return buildMp4(video, audio);
}

function readTrack(bytes) {
    const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    const top = readBoxes(data, 0, data.length);
    const moov = top.find((box) => box.type === "moov");
    if (!moov) throw new Error("moov");
    const trak = readBoxes(data, moov.content, moov.end).find((box) => box.type === "trak");
    if (!trak) throw new Error("trak");
    const trakBoxes = readBoxes(data, trak.content, trak.end);
    const mdia = trakBoxes.find((box) => box.type === "mdia");
    const mdiaBoxes = readBoxes(data, mdia.content, mdia.end);
    const mdhd = mdiaBoxes.find((box) => box.type === "mdhd");
    const hdlr = mdiaBoxes.find((box) => box.type === "hdlr");
    const minf = mdiaBoxes.find((box) => box.type === "minf");
    const minfBoxes = readBoxes(data, minf.content, minf.end);
    const stbl = minfBoxes.find((box) => box.type === "stbl");
    const stsd = readBoxes(data, stbl.content, stbl.end).find((box) => box.type === "stsd");
    const header = minfBoxes.find((box) => box.type === "vmhd" || box.type === "smhd");
    const dinf = minfBoxes.find((box) => box.type === "dinf");
    const edts = trakBoxes.find((box) => box.type === "edts");
    const timescale = readTimescale(data, mdhd);
    const samples = [];
    for (let index = 0; index < top.length; index += 1) {
        const box = top[index];
        if (box.type !== "moof") continue;
        let mdat = null;
        for (let next = index + 1; next < top.length; next += 1) {
            if (top[next].type === "mdat") {
                mdat = top[next];
                break;
            }
            if (top[next].type === "moof") break;
        }
        if (!mdat) continue;
        readFragment(data, box, mdat, samples);
    }
    if (!samples.length) throw new Error("muestras");
    return {
        handler: fourccAt(data, hdlr.start + 16),
        timescale,
        samples,
        stsd: sliceBox(data, stsd),
        hdlr: sliceBox(data, hdlr),
        header: sliceBox(data, header),
        dinf: sliceBox(data, dinf),
        edts: edts ? sliceBox(data, edts) : null,
        width: readFixed(data, trakBoxes.find((box) => box.type === "tkhd"), true),
        height: readFixed(data, trakBoxes.find((box) => box.type === "tkhd"), false),
    };
}

function readFragment(data, moof, mdat, samples) {
    const children = readBoxes(data, moof.content, moof.end);
    children.forEach((child) => {
        if (child.type !== "traf") return;
        const parts = readBoxes(data, child.content, child.end);
        const tfhd = parts.find((box) => box.type === "tfhd");
        const defaults = readTfhd(data, tfhd);
        parts.forEach((box) => {
            if (box.type !== "trun") return;
            readTrun(data, box, moof.start, mdat.content, defaults, samples);
        });
    });
}

function readTfhd(data, box) {
    const view = viewOf(data);
    const flags = view.getUint32(box.content) & 0xffffff;
    let offset = box.content + 4 + 4;
    if (flags & 0x000001) offset += 8;
    if (flags & 0x000002) offset += 4;
    const defaults = { duration: 0, size: 0, flags: 0 };
    if (flags & 0x000008) {
        defaults.duration = view.getUint32(offset);
        offset += 4;
    }
    if (flags & 0x000010) {
        defaults.size = view.getUint32(offset);
        offset += 4;
    }
    if (flags & 0x000020) {
        defaults.flags = view.getUint32(offset);
    }
    return defaults;
}

function readTrun(data, box, moofStart, mdatContent, defaults, samples) {
    const view = viewOf(data);
    const word = view.getUint32(box.content);
    const version = word >>> 24;
    const flags = word & 0xffffff;
    let offset = box.content + 4;
    const count = view.getUint32(offset);
    offset += 4;
    let cursor = mdatContent;
    if (flags & 0x000001) {
        cursor = moofStart + view.getInt32(offset);
        offset += 4;
    }
    let firstFlags = defaults.flags;
    if (flags & 0x000004) {
        firstFlags = view.getUint32(offset);
        offset += 4;
    }
    for (let index = 0; index < count; index += 1) {
        let duration = defaults.duration;
        let size = defaults.size;
        let sampleFlags = index === 0 ? firstFlags : defaults.flags;
        let composition = 0;
        if (flags & 0x000100) {
            duration = view.getUint32(offset);
            offset += 4;
        }
        if (flags & 0x000200) {
            size = view.getUint32(offset);
            offset += 4;
        }
        if (flags & 0x000400) {
            sampleFlags = view.getUint32(offset);
            offset += 4;
        }
        if (flags & 0x000800) {
            composition = version === 0 ? view.getUint32(offset) : view.getInt32(offset);
            offset += 4;
        }
        if (cursor < 0 || size < 0 || cursor + size > data.length) throw new Error("muestra");
        samples.push({
            duration,
            size,
            composition,
            sync: (sampleFlags & 0x00010000) === 0,
            bytes: data.subarray(cursor, cursor + size),
        });
        cursor += size;
    }
}

function readTimescale(data, mdhd) {
    const view = viewOf(data);
    const version = data[mdhd.content];
    const timescaleAt = mdhd.content + (version === 1 ? 20 : 12);
    return view.getUint32(timescaleAt);
}

function readFixed(data, tkhd, width) {
    if (!tkhd) return 0;
    const view = viewOf(data);
    const version = data[tkhd.content];
    const at = tkhd.end - (width ? 8 : 4);
    if (version === 1 && tkhd.end - tkhd.content < 96) return 0;
    return view.getUint32(at);
}

function sliceBox(data, box) {
    return data.slice(box.start, box.end);
}

function fourccAt(data, offset) {
    return String.fromCharCode(data[offset], data[offset + 1], data[offset + 2], data[offset + 3]);
}

function readBoxes(data, start, end) {
    const view = viewOf(data);
    const boxes = [];
    let offset = start;
    while (offset + 8 <= end && offset + 8 <= data.length) {
        let size = view.getUint32(offset);
        const type = fourccAt(data, offset + 4);
        let header = 8;
        if (size === 1 && offset + 16 <= data.length) {
            size = view.getUint32(offset + 8) * 4294967296 + view.getUint32(offset + 12);
            header = 16;
        } else if (size === 0) {
            size = end - offset;
        }
        if (size < header) break;
        const boxEnd = offset + size;
        if (boxEnd > end || boxEnd > data.length) break;
        boxes.push({ type, start: offset, content: offset + header, end: boxEnd });
        offset = boxEnd;
    }
    return boxes;
}

function viewOf(data) {
    return new DataView(data.buffer, data.byteOffset, data.byteLength);
}

function buildMp4(video, audio) {
    const videoPayload = joinSamples(video.samples);
    const audioPayload = joinSamples(audio.samples);
    const payloadLength = videoPayload.length + audioPayload.length;
    const mdatHeader = payloadLength + 8 >= 4294967296 ? 16 : 8;
    const ftyp = box("ftyp", ascii("isom"), u32(0x200), ascii("isom"), ascii("iso2"), ascii("mp41"));
    const movieTimescale = 1000;
    const videoSeconds = totalDuration(video.samples) / video.timescale;
    const audioSeconds = totalDuration(audio.samples) / audio.timescale;
    const movieDuration = Math.round(Math.max(videoSeconds, audioSeconds) * movieTimescale);
    let moov = movieBox(video, audio, movieTimescale, movieDuration, 0, videoPayload.length);
    const payloadStart = ftyp.length + moov.length + mdatHeader;
    moov = movieBox(video, audio, movieTimescale, movieDuration, payloadStart, videoPayload.length);
    const mdat = mdatBox(payloadLength);
    const output = new Uint8Array(payloadStart + payloadLength);
    let cursor = 0;
    [ftyp, moov, mdat, videoPayload, audioPayload].forEach((part) => {
        output.set(part, cursor);
        cursor += part.length;
    });
    return output;
}

function movieBox(video, audio, timescale, duration, payloadStart, videoLength) {
    const mvhd = version0("mvhd", concat(
        u32(0),
        u32(0),
        u32(timescale),
        u32(duration),
        u32(0x00010000),
        u16(0x0100),
        u16(0),
        u32(0),
        u32(0),
        matrix(),
        new Uint8Array(24),
        u32(3),
    ));
    const videoTrak = trackBox(video, 1, timescale, Math.round((totalDuration(video.samples) / video.timescale) * timescale), payloadStart, true);
    const audioTrak = trackBox(audio, 2, timescale, Math.round((totalDuration(audio.samples) / audio.timescale) * timescale), payloadStart + videoLength, false);
    return box("moov", mvhd, videoTrak, audioTrak);
}

function trackBox(track, id, movieTimescale, movieDuration, chunkOffset, video) {
    const tkhd = version0("tkhd", concat(
        u32(0),
        u32(0),
        u32(id),
        u32(0),
        u32(movieDuration),
        new Uint8Array(8),
        u16(0),
        u16(0),
        u16(video ? 0 : 0x0100),
        u16(0),
        matrix(),
        u32(video ? track.width : 0),
        u32(video ? track.height : 0),
    ));
    const duration = totalDuration(track.samples);
    const mdhd = duration <= 0xffffffff
        ? version0("mdhd", concat(u32(0), u32(0), u32(track.timescale), u32(duration), u16(0x55c4), u16(0)))
        : box("mdhd", u32(0x01000000), u64(0), u64(0), u32(track.timescale), u64(duration), u16(0x55c4), u16(0));
    const table = sampleTable(track, chunkOffset, video);
    const minf = box("minf", track.header, track.dinf, table);
    const mdia = box("mdia", mdhd, track.hdlr, minf);
    return box("trak", tkhd, track.edts || new Uint8Array(0), mdia);
}

function sampleTable(track, chunkOffset, video) {
    const samples = track.samples;
    const stts = runTable("stts", samples, (sample) => sample.duration);
    const needsCtts = samples.some((sample) => sample.composition !== 0);
    const ctts = needsCtts ? runTable("ctts", samples, (sample) => sample.composition, true) : new Uint8Array(0);
    const stsc = box("stsc", u32(0), u32(1), u32(1), u32(samples.length), u32(1));
    const stsz = sizeTable(samples);
    const stco = box("co64", u32(0), u32(1), u64(chunkOffset));
    let stss = new Uint8Array(0);
    if (video) {
        const keys = [];
        samples.forEach((sample, index) => {
            if (sample.sync) keys.push(index + 1);
        });
        if (!keys.length) keys.push(1);
        const body = [u32(0), u32(keys.length)];
        keys.forEach((number) => body.push(u32(number)));
        stss = box("stss", ...body);
    }
    return box("stbl", track.stsd, stts, ctts, stsc, stsz, stco, stss);
}

function runTable(type, samples, valueOf, signed) {
    const runs = [];
    samples.forEach((sample) => {
        const value = valueOf(sample) | 0;
        const last = runs[runs.length - 1];
        if (last && last.value === value) last.count += 1;
        else runs.push({ value, count: 1 });
    });
    const version = signed && runs.some((run) => run.value < 0) ? 1 : 0;
    const body = [u32((version << 24) >>> 0), u32(runs.length)];
    runs.forEach((run) => {
        body.push(u32(run.count));
        body.push(signed ? i32(run.value) : u32(run.value));
    });
    return box(type, ...body);
}

function sizeTable(samples) {
    const same = samples.every((sample) => sample.size === samples[0].size);
    if (same) return box("stsz", u32(0), u32(samples[0].size), u32(samples.length));
    const body = [u32(0), u32(0), u32(samples.length)];
    samples.forEach((sample) => body.push(u32(sample.size)));
    return box("stsz", ...body);
}

function mdatBox(payloadLength) {
    const size = payloadLength + 8;
    if (size < 4294967296) return concat(u32(size), ascii("mdat"));
    return concat(u32(1), ascii("mdat"), u64(payloadLength + 16));
}

function joinSamples(samples) {
    const length = samples.reduce((sum, sample) => sum + sample.size, 0);
    const payload = new Uint8Array(length);
    let offset = 0;
    samples.forEach((sample) => {
        payload.set(sample.bytes, offset);
        offset += sample.size;
    });
    return payload;
}

function totalDuration(samples) {
    return samples.reduce((sum, sample) => sum + sample.duration, 0);
}

function version0(type, payload) {
    return box(type, u32(0), payload);
}

function matrix() {
    return concat(
        u32(0x00010000), u32(0), u32(0),
        u32(0), u32(0x00010000), u32(0),
        u32(0), u32(0), u32(0x40000000),
    );
}

function box(type, ...parts) {
    const payload = parts.reduce((sum, part) => sum + (part ? part.length : 0), 0);
    const size = payload + 8;
    if (size >= 4294967296) throw new Error("caja");
    return concat(u32(size), ascii(type), ...parts.filter(Boolean));
}

function concat(...parts) {
    const list = parts.filter((part) => part && part.length);
    const length = list.reduce((sum, part) => sum + part.length, 0);
    const output = new Uint8Array(length);
    let offset = 0;
    list.forEach((part) => {
        output.set(part, offset);
        offset += part.length;
    });
    return output;
}

function ascii(text) {
    return Uint8Array.from(text, (char) => char.charCodeAt(0));
}

function u16(value) {
    const bytes = new Uint8Array(2);
    new DataView(bytes.buffer).setUint16(0, value);
    return bytes;
}

function u32(value) {
    const bytes = new Uint8Array(4);
    new DataView(bytes.buffer).setUint32(0, value >>> 0);
    return bytes;
}

function i32(value) {
    const bytes = new Uint8Array(4);
    new DataView(bytes.buffer).setInt32(0, value | 0);
    return bytes;
}

function u64(value) {
    const bytes = new Uint8Array(8);
    const view = new DataView(bytes.buffer);
    const high = Math.floor(value / 4294967296);
    view.setUint32(0, high);
    view.setUint32(4, value >>> 0);
    return bytes;
}

if (typeof globalThis !== "undefined") globalThis.muxMp4 = muxMp4;
