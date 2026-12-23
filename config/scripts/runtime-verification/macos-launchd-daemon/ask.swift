// Asks for one permission, which prompts when Orca has no decision yet.
import EventKit
import Foundation
let done = DispatchSemaphore(value: 0)
print("status before", EKEventStore.authorizationStatus(for: .reminder).rawValue)
fflush(stdout)
let store = EKEventStore()
store.requestFullAccessToReminders { ok, error in print("answer", ok, error?.localizedDescription ?? ""); fflush(stdout); done.signal() }
done.wait()
print("status after", EKEventStore.authorizationStatus(for: .reminder).rawValue)
