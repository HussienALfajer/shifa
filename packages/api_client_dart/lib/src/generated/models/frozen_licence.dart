// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'licence_kind.dart';

part 'frozen_licence.g.dart';

@JsonSerializable()
class FrozenLicence {
  const FrozenLicence({required this.kind, required this.number});

  factory FrozenLicence.fromJson(Map<String, Object?> json) =>
      _$FrozenLicenceFromJson(json);

  final LicenceKind kind;
  final String number;

  Map<String, Object?> toJson() => _$FrozenLicenceToJson(this);
}
