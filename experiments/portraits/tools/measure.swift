// Measures a face with what macOS has built in (Vision). Works without a network; only needed when a new photograph is
// prepared, never in the game.
//   swiftc -O measure.swift -o <somewhere>/measure && measure <picture> <out.json> <matte.png>
// out.json: size, face box, points per feature (pixels from the top left), roll and yaw. matte.png: the person, white.
import AppKit
import CoreImage
import Foundation
import Vision

let a = CommandLine.arguments
guard a.count > 3, let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: a[1]) as CFURL, nil),
  let img = CGImageSourceCreateImageAtIndex(src, 0, nil)
else {
  print("measure <picture> <out.json> <matte.png>")
  exit(1)
}
let W = CGFloat(img.width), H = CGFloat(img.height)
let marks = VNDetectFaceLandmarksRequest()
let person = VNGeneratePersonSegmentationRequest()
person.qualityLevel = .accurate
person.outputPixelFormat = kCVPixelFormatType_OneComponent8
let h = VNImageRequestHandler(cgImage: img, options: [:])
do { try h.perform([marks, person]) } catch { print("failed: \(error)"); exit(2) }
var faces: [[String: Any]] = []
for f in marks.results ?? [] {
  guard let l = f.landmarks else { continue }
  func p(_ r: VNFaceLandmarkRegion2D?) -> [[Double]] {
    guard let r = r else { return [] }
    return r.pointsInImage(imageSize: CGSize(width: W, height: H)).map { [Double($0.x), Double(H - $0.y)] }
  }
  let b = f.boundingBox
  var o: [String: Any] = [:]
  let box: [Double] = [Double(b.minX * W), Double((1 - b.maxY) * H), Double(b.width * W), Double(b.height * H)]
  o["box"] = box
  o["roll"] = f.roll?.doubleValue ?? 0
  o["yaw"] = f.yaw?.doubleValue ?? 0
  o["sure"] = Double(f.confidence)
  o["contour"] = p(l.faceContour)
  o["leftEye"] = p(l.leftEye)
  o["rightEye"] = p(l.rightEye)
  o["leftBrow"] = p(l.leftEyebrow)
  o["rightBrow"] = p(l.rightEyebrow)
  o["nose"] = p(l.nose)
  o["crest"] = p(l.noseCrest)
  o["median"] = p(l.medianLine)
  o["outerLips"] = p(l.outerLips)
  o["innerLips"] = p(l.innerLips)
  o["leftPupil"] = p(l.leftPupil)
  o["rightPupil"] = p(l.rightPupil)
  faces.append(o)
}
let out: [String: Any] = ["w": img.width, "h": img.height, "faces": faces]
try JSONSerialization.data(withJSONObject: out).write(to: URL(fileURLWithPath: a[2]))
if let m = person.results?.first?.pixelBuffer {
  var ci = CIImage(cvPixelBuffer: m)
  ci = ci.transformed(by: CGAffineTransform(scaleX: W / ci.extent.width, y: H / ci.extent.height))
  let c = CIContext(options: [.useSoftwareRenderer: true])
  if let cg = c.createCGImage(ci, from: CGRect(x: 0, y: 0, width: W, height: H)),
    let d = NSBitmapImageRep(cgImage: cg).representation(using: .png, properties: [:])
  {
    try d.write(to: URL(fileURLWithPath: a[3]))
  }
}
print("\(faces.count) faces")
