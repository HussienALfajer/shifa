// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'app_link_end_reason.dart';

part 'end_app_link.g.dart';

@JsonSerializable()
class EndAppLink {
  const EndAppLink({
    required this.commandId,
    required this.expectVersion,
    required this.reason,
  });

  factory EndAppLink.fromJson(Map<String, Object?> json) =>
      _$EndAppLinkFromJson(json);

  final String commandId;
  final int expectVersion;
  final AppLinkEndReason reason;

  Map<String, Object?> toJson() => _$EndAppLinkToJson(this);
}
