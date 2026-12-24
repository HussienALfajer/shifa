// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'typed_address.dart';

part 'change_address_request.g.dart';

@JsonSerializable()
class ChangeAddressRequest {
  const ChangeAddressRequest({
    required this.address,
    required this.commandId,
    required this.expectVersion,
    required this.reason,
  });

  factory ChangeAddressRequest.fromJson(Map<String, Object?> json) =>
      _$ChangeAddressRequestFromJson(json);

  final TypedAddress address;
  final String commandId;
  final int expectVersion;
  final String reason;

  Map<String, Object?> toJson() => _$ChangeAddressRequestToJson(this);
}
