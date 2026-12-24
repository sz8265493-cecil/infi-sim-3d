import Foundation
import AVFoundation
import ImageIO
import CoreGraphics
import CoreVideo

// swiftc -O tools/encode.swift -o infi-encode
let width = 1280
let height = 720
let fps: Int32 = 20

struct EncodeError: LocalizedError {
    let message: String
    init(_ message: String) { self.message = message }
    var errorDescription: String? { message }
}

func inspect(_ url: URL, expected: Int? = nil) async throws {
    let asset = AVURLAsset(url: url, options: [AVURLAssetPreferPreciseDurationAndTimingKey: true])
    let duration = try await asset.load(.duration)
    let tracks = try await asset.loadTracks(withMediaType: .video)
    guard let track = tracks.first else { throw EncodeError("No video stream at \(url.path)") }
    let (size, rate, descriptions) = try await track.load(.naturalSize, .nominalFrameRate, .formatDescriptions)
    let h264 = descriptions.first.map { CMFormatDescriptionGetMediaSubType($0) == kCMVideoCodecType_H264 } ?? false
    let audio = try await asset.loadTracks(withMediaType: .audio)
    print("\(url.path)  \(h264 ? "H.264" : "other")  \(Int(size.width))x\(Int(size.height))  \(rate) fps  duration=\(String(format: "%.3f",duration.seconds))s  audioTracks=\(audio.count)")
    if let count = expected {
        guard h264, size.width == CGFloat(width), size.height == CGFloat(height), audio.isEmpty,
              abs(duration.seconds - Double(count)/Double(fps)) < 0.001 else {
            throw EncodeError("Output verification failed for \(count) frames")
        }
    }
}

func newFrame(_ url: URL, _ pool: CVPixelBufferPool) throws -> CVPixelBuffer {
    guard let source = CGImageSourceCreateWithURL(url as CFURL, nil),
          let image = CGImageSourceCreateImageAtIndex(source, 0, nil) else {
        throw EncodeError("Cannot decode \(url.path)")
    }
    guard image.width == width, image.height == height else {
        throw EncodeError("Expected \(width)x\(height), found \(image.width)x\(image.height) at \(url.path)")
    }
    var buffer: CVPixelBuffer?
    let result = CVPixelBufferPoolCreatePixelBuffer(nil, pool, &buffer)
    guard result == kCVReturnSuccess, let frame = buffer else { throw EncodeError("CVPixelBufferPool error \(result)") }
    guard CVPixelBufferLockBaseAddress(frame, []) == kCVReturnSuccess else { throw EncodeError("Could not lock buffer") }
    defer { CVPixelBufferUnlockBaseAddress(frame, []) }
    let info = CGBitmapInfo.byteOrder32Little.rawValue | CGImageAlphaInfo.premultipliedFirst.rawValue
    guard let ctx = CGContext(data: CVPixelBufferGetBaseAddress(frame), width: width, height: height,
                              bitsPerComponent: 8, bytesPerRow: CVPixelBufferGetBytesPerRow(frame),
                              space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: info) else {
        throw EncodeError("Could not create BGRA context")
    }
    ctx.draw(image, in: CGRect(x: 0, y: 0, width: width, height: height))
    return frame
}

func encode(_ directory: URL, _ dest: URL) async throws {
    let fm = FileManager.default
    let frames = try fm.contentsOfDirectory(at: directory, includingPropertiesForKeys: nil).filter {
        $0.pathExtension == "jpg" && Int($0.deletingPathExtension().lastPathComponent) != nil
    }
    guard !frames.isEmpty else { throw EncodeError("No numbered JPEGs in \(directory.path)") }
    let sequence = (0..<frames.count).map { directory.appendingPathComponent(String(format: "%04d.jpg", $0)) }
    if let gap = sequence.first(where: { !fm.fileExists(atPath: $0.path) }) {
        throw EncodeError("Missing frame \(gap.path)")
    }
    guard !fm.fileExists(atPath: dest.path) else { throw EncodeError("Output already exists: \(dest.path)") }
    let writer = try AVAssetWriter(outputURL: dest, fileType: .mp4)
    writer.shouldOptimizeForNetworkUse = true
    let settings: [String: Any] = [
        AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: width, AVVideoHeightKey: height,
        AVVideoCompressionPropertiesKey: [
            AVVideoAverageBitRateKey: 4_000_000, AVVideoExpectedSourceFrameRateKey: fps,
            AVVideoMaxKeyFrameIntervalKey: fps * 2, AVVideoAllowFrameReorderingKey: false,
            AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel
        ] as [String: Any]
    ]
    let input = AVAssetWriterInput(mediaType: .video, outputSettings: settings)
    input.expectsMediaDataInRealTime = false
    input.mediaTimeScale = 600
    let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: [
        kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
        kCVPixelBufferWidthKey as String: width, kCVPixelBufferHeightKey as String: height,
        kCVPixelBufferCGImageCompatibilityKey as String: true, kCVPixelBufferCGBitmapContextCompatibilityKey as String: true
    ])
    guard writer.canAdd(input) else { throw EncodeError("H.264 input refused") }
    writer.add(input)
    guard writer.startWriting() else { throw writer.error ?? EncodeError("Cannot start writer") }
    defer { if writer.status == .writing { writer.cancelWriting() } }
    writer.startSession(atSourceTime: .zero)
    guard let pool = adaptor.pixelBufferPool else { throw EncodeError("Missing pixel buffer pool") }
    for (idx, url) in sequence.enumerated() {
        let deadline = Date().addingTimeInterval(20)
        while !input.isReadyForMoreMediaData {
            guard writer.status == .writing, Date() < deadline else { throw writer.error ?? EncodeError("Stalled at frame \(idx)") }
            try await Task.sleep(nanoseconds: 1_000_000)
        }
        try autoreleasepool {
            let frame = try newFrame(url, pool)
            let time = CMTime(value: Int64(idx), timescale: fps)
            guard adaptor.append(frame, withPresentationTime: time) else { throw writer.error ?? EncodeError("Failed at frame \(idx)") }
        }
    }
    writer.endSession(atSourceTime: CMTime(value: Int64(sequence.count), timescale: fps))
    input.markAsFinished()
    await writer.finishWriting()
    guard writer.status == .completed else { throw writer.error ?? EncodeError("Failed to finalize asset") }
    print("Encoded \(sequence.count) frames")
    try await inspect(dest, expected: sequence.count)
}

do {
    let args = CommandLine.arguments
    guard args.count == 3 else { throw EncodeError("Usage: \(args[0]) FRAME_DIR OUTPUT.mp4 | --check VIDEO.mp4") }
    let dest = URL(fileURLWithPath: args[2])
    if args[1] == "--check" { try await inspect(dest) }
    else { try await encode(URL(fileURLWithPath: args[1], isDirectory: true), dest) }
} catch {
    FileHandle.standardError.write(Data("Error: \(error.localizedDescription) \((error as NSError).userInfo)\n".utf8))
    exit(1)
}
