import 'package:flutter/foundation.dart';
import 'package:patient_app/src/data/config/app_version.dart';

/// What the server says about the app itself (`GET /public/app-config`).
/// Whatever is missing or unreadable limits nothing: a mistake there must not
/// lock every patient out.
@immutable
class AppConfig {
  /// The given limits.
  const new({
    this.oldest,
    this.latest,
    this.maintenanceUntil,
    this.supportPhone,
    this.minSdk,
  });

  /// Reads the server's answer or what [toJson] wrote.
  factory fromJson(Map<String, Object?> json) => AppConfig(
    oldest: _version(json['oldest']),
    latest: _version(json['latest']),
    maintenanceUntil: switch (json['maintenanceUntil']) {
      final String at => DateTime.tryParse(at)?.toUtc(),
      _ => null,
    },
    supportPhone: switch (json['supportPhone']) {
      final String phone => phone,
      _ => null,
    },
    minSdk: switch (json['minSdk']) {
      final int sdk => sdk,
      _ => null,
    },
  );

  /// The oldest version the server still answers.
  final AppVersion? oldest;

  /// The newest version there is.
  final AppVersion? latest;

  /// Maintenance goes on until then.
  final DateTime? maintenanceUntil;

  /// Whom to call.
  final String? supportPhone;

  /// The oldest Android the newest version runs on; when the phone is older,
  /// updating cannot help.
  final int? minSdk;

  /// What is kept on the phone.
  Map<String, Object?> toJson() => {
    'oldest': ?oldest?.toString(),
    'latest': ?latest?.toString(),
    'maintenanceUntil': ?maintenanceUntil?.toIso8601String(),
    'supportPhone': ?supportPhone,
    'minSdk': ?minSdk,
  };
}

AppVersion? _version(Object? value) =>
    value is String ? AppVersion.tryParse(value) : null;
