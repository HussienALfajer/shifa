// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'typed_address.dart';

part 'check_address_request.g.dart';

@JsonSerializable()
class CheckAddressRequest {
  const CheckAddressRequest({required this.address});

  factory CheckAddressRequest.fromJson(Map<String, Object?> json) =>
      _$CheckAddressRequestFromJson(json);

  final TypedAddress address;

  Map<String, Object?> toJson() => _$CheckAddressRequestToJson(this);
}
