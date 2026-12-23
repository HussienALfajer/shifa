// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'print_logo_ref.dart';

part 'save_branding.g.dart';

@JsonSerializable()
class SaveBranding {
  const SaveBranding({
    required this.footer,
    required this.logo,
    required this.printedName,
    required this.secondLine,
    required this.showAddress,
    required this.showPhones,
  });

  factory SaveBranding.fromJson(Map<String, Object?> json) =>
      _$SaveBrandingFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? footer;
  @JsonKey(includeIfNull: true)
  final PrintLogoRef? logo;
  final String printedName;
  @JsonKey(includeIfNull: true)
  final String? secondLine;
  final bool showAddress;
  final bool showPhones;

  Map<String, Object?> toJson() => _$SaveBrandingToJson(this);
}
