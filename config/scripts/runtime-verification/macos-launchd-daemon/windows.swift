import CoreGraphics
import Foundation
for w in CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as! [[String: Any]] {
    let b = w["kCGWindowBounds"] as! [String: Any]
    print(w["kCGWindowNumber"]!, w["kCGWindowOwnerName"] ?? "", "|", w["kCGWindowName"] ?? "", "|", b["X"]!, b["Y"]!, b["Width"]!, b["Height"]!)
}
