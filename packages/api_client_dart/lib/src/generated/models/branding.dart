// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'print_logo.dart';

part 'branding.g.dart';

@JsonSerializable()
class Branding {
  const Branding({
    required this.footer,
    required this.logo,
    required this.printedName,
    required this.secondLine,
    required this.showAddress,
    required this.showPhones,
  });

  factory Branding.fromJson(Map<String, Object?> json) =>
      _$BrandingFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? footer;
  @JsonKey(includeIfNull: true)
  final PrintLogo? logo;
  final String printedName;
  @JsonKey(includeIfNull: true)
  final String? secondLine;
  final bool showAddress;
  final bool showPhones;

  Map<String, Object?> toJson() => _$BrandingToJson(this);
}
