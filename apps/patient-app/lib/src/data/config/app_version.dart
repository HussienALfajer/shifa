import 'package:flutter/foundation.dart';

/// A version `major.minor.patch`, compared number by number.
@immutable
class AppVersion implements Comparable<AppVersion> {
  /// The version [major].[minor].[patch].
  const new(this.major, this.minor, this.patch);

  /// Reads «1.4.2» (also «1.4», «1.4.2+17»); null for anything else.
  static AppVersion? tryParse(String text) {
    final match = RegExp(r'^(\d{1,6})\.(\d{1,6})(?:\.(\d{1,6}))?(?:\+.*)?$')
        .firstMatch(text.trim());
    if (match == null) return null;
    return AppVersion(
      int.parse(match[1]!),
      int.parse(match[2]!),
      int.parse(match[3] ?? '0'),
    );
  }

  /// The first number.
  final int major;

  /// The second.
  final int minor;

  /// The third.
  final int patch;

  @override
  int compareTo(AppVersion other) {
    if (major != other.major) return major.compareTo(other.major);
    if (minor != other.minor) return minor.compareTo(other.minor);
    return patch.compareTo(other.patch);
  }

  /// Whether this is older than [other].
  bool operator <(AppVersion other) => compareTo(other) < 0;

  @override
  bool operator ==(Object other) =>
      other is AppVersion && compareTo(other) == 0;

  @override
  int get hashCode => Object.hash(major, minor, patch);

  @override
  String toString() => '$major.$minor.$patch';
}
