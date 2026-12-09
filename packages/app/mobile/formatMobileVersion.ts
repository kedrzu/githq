/**
 * The phone app's version as iOS shows it (mobile D5): `0.3.0` from the App Store, `0.3.0 (214)` from TestFlight, whose
 * builds share a version and differ by their build number.
 * @util
 * @__NO_SIDE_EFFECTS__
 */
export function formatMobileVersion({ version, build, stream }: MobileBuild) {
    return stream === 'stable' ? version : `${version} (${build})`;
}
