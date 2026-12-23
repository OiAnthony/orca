import Foundation
let host = CommandLine.arguments[1], port = UInt16(CommandLine.arguments[2])!
var a = sockaddr_in(); a.sin_family = sa_family_t(AF_INET); a.sin_port = port.bigEndian; inet_pton(AF_INET, host, &a.sin_addr)
let s = socket(AF_INET, SOCK_STREAM, 0); var tv = timeval(tv_sec: 4, tv_usec: 0)
setsockopt(s, SOL_SOCKET, SO_RCVTIMEO, &tv, 16); setsockopt(s, SOL_SOCKET, SO_SNDTIMEO, &tv, 16)
let r = withUnsafePointer(to: &a) { $0.withMemoryRebound(to: sockaddr.self, capacity: 1) { connect(s, $0, 16) } }
if r != 0 { print("own-program FAILED:", String(cString: strerror(errno))); exit(1) }
var b = [UInt8](repeating: 0, count: 60); let n = read(s, &b, 60)
print("own-program reached", host, "->", String(decoding: b[0..<max(0, n)], as: UTF8.self).trimmingCharacters(in: .whitespacesAndNewlines))
