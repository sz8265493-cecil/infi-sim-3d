import Foundation
import AVFoundation
import AudioToolbox

// Copy an existing H.264 bitstream and encode the supplied 48 kHz stereo
// soundtrack once as AAC-LC. Nothing reads from playback devices.
struct Failure: LocalizedError {
    let message: String
    init(_ message: String) { self.message = message }
    var errorDescription: String? { message }
}
func require(_ ok: Bool, _ reason: String) throws {
    if !ok { throw Failure(reason) }
}
func precise(_ url: URL) -> AVURLAsset {
    AVURLAsset(url: url, options: [AVURLAssetPreferPreciseDurationAndTimingKey: true])
}
func single(_ asset: AVAsset, _ type: AVMediaType) async throws -> AVAssetTrack {
    let tracks = try await asset.loadTracks(withMediaType: type)
    guard tracks.count == 1, let track = tracks.first else {
        throw Failure("Expected one \(type.rawValue) track, found \(tracks.count)")
    }
    return track
}
func format(_ track: AVAssetTrack) async throws -> CMFormatDescription {
    guard let f = try await track.load(.formatDescriptions).first else { throw Failure("Missing track format") }
    return f
}
func checkAudio(_ track: AVAssetTrack, compressed: Bool) async throws -> CMFormatDescription {
    let f = try await format(track)
    guard let d = CMAudioFormatDescriptionGetStreamBasicDescription(f)?.pointee else {
        throw Failure("Missing audio stream description")
    }
    try require(d.mSampleRate == 48000 && d.mChannelsPerFrame == 2, "Expected 48 kHz stereo audio")
    if compressed {
        try require(d.mFormatID == kAudioFormatMPEG4AAC, "Expected AAC in output")
    } else {
        try require(d.mFormatID == kAudioFormatLinearPCM && d.mBitsPerChannel == 16, "Expected PCM16 WAV")
    }
    return f
}
func decimal(_ d: Double) -> String { String(format:"%.4f", d) }
func db(_ amplitude: Double) -> String { String(format:"%.1f", 20 * log10(max(1e-12,amplitude))) }

// Check the actual decoded waveform, not only MP4 metadata.
func verify(_ url: URL, expected: CMTime, frames: Int) async throws {
    let asset = precise(url)
    let v = try await single(asset, .video), a = try await single(asset, .audio)
    let vf = try await format(v)
    try require(CMFormatDescriptionGetMediaSubType(vf) == kCMVideoCodecType_H264, "Expected H.264 in output")
    _ = try await checkAudio(a, compressed: true)
    let size = try await v.load(.naturalSize), rate = try await v.load(.nominalFrameRate)
    let duration = try await asset.load(.duration).seconds
    let vd = try await v.load(.timeRange).duration.seconds, ad = try await a.load(.timeRange).duration.seconds
    print("MP4 \(decimal(duration)) s, H.264 \(Int(size.width))x\(Int(size.height)) at \(rate) fps, video=\(decimal(vd)) s, AAC 48000 Hz 2 ch=\(decimal(ad)) s")
    let reader = try AVAssetReader(asset: asset)
    let audio = AVAssetReaderTrackOutput(track: a, outputSettings: [
        AVFormatIDKey: kAudioFormatLinearPCM, AVLinearPCMBitDepthKey: 32, AVLinearPCMIsFloatKey: true,
        AVLinearPCMIsBigEndianKey: false, AVLinearPCMIsNonInterleaved: false
    ])
    let video = AVAssetReaderTrackOutput(track: v, outputSettings: nil)
    reader.add(audio); reader.add(video)
    guard reader.startReading() else { throw reader.error ?? Failure("Cannot read output") }
    var samples=0, peaks=[0.0,0.0], energies=[0.0,0.0], packets=0
    var runningVideo=true, runningAudio=true
    while runningVideo || runningAudio {
        try autoreleasepool {
            if runningVideo {
                if let buf = video.copyNextSampleBuffer() { packets += CMSampleBufferGetNumSamples(buf) }
                else { runningVideo = false }
            }
            if runningAudio {
                guard let buf = audio.copyNextSampleBuffer() else { runningAudio=false; return }
                guard let block = CMSampleBufferGetDataBuffer(buf) else { throw Failure("Unreadable AAC packet") }
                let n = CMSampleBufferGetNumSamples(buf)
                var pcm = [Float](repeating: 0, count: 2*n)
                let result = pcm.withUnsafeMutableBytes {
                    CMBlockBufferCopyDataBytes(block, atOffset: 0, dataLength: $0.count, destination: $0.baseAddress!)
                }
                try require(result == kCMBlockBufferNoErr, "AAC decode failed")
                for i in pcm.indices {
                    let x = Double(pcm[i]), ch = i%2
                    peaks[ch] = max(peaks[ch], abs(x)); energies[ch] += x*x
                }
                samples += n
            }
        }
    }
    guard reader.status == .completed else { throw reader.error ?? Failure("Output stream incomplete") }
    try require(samples>0 && packets==frames, "Unexpected sample count or changed video frame count")
    let rms = energies.map { sqrt($0/Double(samples)) }
    print("Verified \(packets) video frames, \(samples) decoded stereo samples, peak L/R \(db(peaks[0])) / \(db(peaks[1])) dBFS, RMS L/R \(db(rms[0])) / \(db(rms[1])) dBFS")
    try require(rms.allSatisfy { $0.isFinite && $0 > 0 }, "One or both output channels are silent or invalid")
    try require(abs(vd-expected.seconds)<0.002 && abs(duration-expected.seconds)<0.025 &&
                abs(ad-vd)<0.025 && abs(Double(samples)/48000-vd)<0.025, "Track duration mismatch")
}

func mux(_ videoURL: URL,_ wavURL: URL,_ dest: URL) async throws {
    try require(!FileManager.default.fileExists(atPath:dest.path), "Output already exists: \(dest.path)")
    let video = precise(videoURL), audio = precise(wavURL)
    let v = try await single(video, .video), a = try await single(audio, .audio)
    let vf = try await format(v), af = try await checkAudio(a, compressed:false)
    try require(CMFormatDescriptionGetMediaSubType(vf) == kCMVideoCodecType_H264, "Expected H.264 source")
    let duration = try await v.load(.timeRange).duration
    let wavTime = try await a.load(.timeRange).duration.seconds
    try require(duration.seconds>0 && abs(wavTime-duration.seconds)<0.002, "Video \(decimal(duration.seconds)) s, WAV \(decimal(wavTime)) s. Expected matching duration")
    let vr = try AVAssetReader(asset:video), ar = try AVAssetReader(asset:audio)
    let vi = AVAssetReaderTrackOutput(track:v,outputSettings:nil)
    let ai = AVAssetReaderTrackOutput(track:a,outputSettings:nil)
    vr.add(vi); ar.add(ai)
    let w = try AVAssetWriter(outputURL:dest,fileType:.mp4)
    w.shouldOptimizeForNetworkUse=true
    let vo = AVAssetWriterInput(mediaType:.video,outputSettings:nil,sourceFormatHint:vf)
    vo.transform = try await v.load(.preferredTransform)
    vo.mediaTimeScale = try await v.load(.naturalTimeScale)
    let ao = AVAssetWriterInput(mediaType:.audio,outputSettings:[
        AVFormatIDKey:kAudioFormatMPEG4AAC, AVSampleRateKey:48000,
        AVNumberOfChannelsKey:2, AVEncoderBitRateKey:192000
    ],sourceFormatHint:af)
    try require(w.canAdd(vo), "Cannot copy H.264 track"); w.add(vo)
    try require(w.canAdd(ao), "Cannot add AAC track"); w.add(ao)
    guard vr.startReading(), ar.startReading(), w.startWriting() else {
        throw vr.error ?? ar.error ?? w.error ?? Failure("Failed to open streams")
    }
    defer { if w.status == .writing { w.cancelWriting() } }
    w.startSession(atSourceTime:.zero)
    var frames=0, openV=true, openA=true, deadline=Date().addingTimeInterval(30)
    while openV || openA {
        guard w.status == .writing else { throw w.error ?? Failure("Output write failed") }
        var progress=false
        try autoreleasepool {
            if openV && vo.isReadyForMoreMediaData {
                if let buf=vi.copyNextSampleBuffer() {
                    guard vo.append(buf) else { throw w.error ?? Failure("Failed to append H.264 packet") }
                    frames += CMSampleBufferGetNumSamples(buf)
                } else {
                    guard vr.status == .completed else { throw vr.error ?? Failure("Input video incomplete") }
                    vo.markAsFinished();openV=false
                }
                progress=true
            }
            if openA && ao.isReadyForMoreMediaData {
                if let buf=ai.copyNextSampleBuffer() {
                    guard ao.append(buf) else { throw w.error ?? Failure("Failed to encode PCM") }
                } else {
                    guard ar.status == .completed else { throw ar.error ?? Failure("Input WAV incomplete") }
                    ao.markAsFinished();openA=false
                }
                progress=true
            }
        }
        if progress { deadline = Date().addingTimeInterval(30) }
        else {
            try require(Date() < deadline,"MP4 writer stalled")
            try await Task.sleep(nanoseconds:1_000_000)
        }
    }
    w.endSession(atSourceTime:duration)
    await w.finishWriting()
    guard w.status == .completed else { throw w.error ?? Failure("MP4 finalization failed") }
    try await verify(dest,expected:duration,frames:frames)
}
do {
    let args=CommandLine.arguments
    try require(args.count==4,"Usage: infi-mux09 input.mp4 input.wav output.mp4")
    try await mux(URL(fileURLWithPath:args[1]),URL(fileURLWithPath:args[2]),URL(fileURLWithPath:args[3]))
} catch {
    FileHandle.standardError.write(Data("Mux failed: \(error.localizedDescription) \((error as NSError).userInfo)\n".utf8))
    exit(1)
}
