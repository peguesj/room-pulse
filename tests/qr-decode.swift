import AppKit
import Foundation
import Vision

guard CommandLine.arguments.count == 2,
      let image = NSImage(contentsOfFile: CommandLine.arguments[1]) else {
  fputs("unable to read QR image\n", stderr)
  exit(2)
}
var bounds = NSRect(origin: .zero, size: image.size)
guard let cgImage = image.cgImage(forProposedRect: &bounds, context: nil, hints: nil) else {
  fputs("unable to create QR image\n", stderr)
  exit(3)
}
let request = VNDetectBarcodesRequest()
request.symbologies = [.qr]
try VNImageRequestHandler(cgImage: cgImage, options: [:]).perform([request])
guard let payload = request.results?.first?.payloadStringValue else {
  fputs("QR payload not detected\n", stderr)
  exit(4)
}
print(payload)
