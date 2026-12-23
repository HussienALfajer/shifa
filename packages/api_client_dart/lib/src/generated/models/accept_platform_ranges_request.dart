// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'accept_platform_ranges_request.g.dart';

@JsonSerializable()
class AcceptPlatformRangesRequest {
  const AcceptPlatformRangesRequest({
    required this.clinicId,
    required this.version,
  });

  factory AcceptPlatformRangesRequest.fromJson(Map<String, Object?> json) =>
      _$AcceptPlatformRangesRequestFromJson(json);

  final String clinicId;
  final String version;

  Map<String, Object?> toJson() => _$AcceptPlatformRangesRequestToJson(this);
}
